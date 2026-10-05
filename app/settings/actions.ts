"use server"

import { revalidatePath } from "next/cache"
import { requireWriter } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"
import { FITNESS_LEVELS, type FitnessLevel } from "@/lib/fitness-levels"

export type UpdateProfileInput = {
  firstName: string
  lastName: string
  // null = not set. The client sends null for a blank field rather than 0,
  // which every one of these columns rejects.
  age: number | null
  heightIn: number | null
  weightLb: number | null
  fitnessLevel: FitnessLevel | null
  mainGoals: string[]
  calorieGoal: number | null
  proteinGoalG: number | null
  carbGoalG: number | null
  fatGoalG: number | null
}

export type UpdateProfileResult = { ok: true } | { ok: false; error: string }

const NAME_MAX = 80
const GOAL_MAX = 120
const GOALS_MAX = 12

// numeric(5,2) and numeric(6,2) — anything larger overflows the column.
const HEIGHT_MAX = 999.99
const WEIGHT_MAX = 9999.99

// Mirror the `between 1 and …` checks on the nutrition goal columns.
const CALORIE_GOAL_MAX = 20000
const MACRO_GOAL_MAX = 2000

function isGoal(value: number | null, max: number) {
  return value === null || (Number.isInteger(value) && value >= 1 && value <= max)
}

// Two decimals is all the columns keep, so round here rather than letting
// Postgres do it silently behind what the form shows.
function round2(n: number) {
  return Math.round(n * 100) / 100
}

// Server Actions are reachable by direct POST, so everything is re-checked
// here against the schema's constraints. The service-role client bypasses RLS,
// so the signed-in check is the only thing standing between a visitor and a
// write.
export async function updateProfile(
  input: UpdateProfileInput,
): Promise<UpdateProfileResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  const firstName = typeof input?.firstName === "string" ? input.firstName.trim() : ""
  if (!firstName) return { ok: false, error: "First name can't be empty." }
  if (firstName.length > NAME_MAX) {
    return { ok: false, error: `Keep the first name under ${NAME_MAX} characters.` }
  }

  const lastNameRaw = typeof input?.lastName === "string" ? input.lastName.trim() : ""
  if (lastNameRaw.length > NAME_MAX) {
    return { ok: false, error: `Keep the last name under ${NAME_MAX} characters.` }
  }
  const lastName = lastNameRaw || null

  const age = input?.age ?? null
  if (age !== null && !(Number.isInteger(age) && age >= 13 && age <= 120)) {
    return { ok: false, error: "Age has to be a whole number between 13 and 120." }
  }

  const heightIn = input?.heightIn ?? null
  if (heightIn !== null && !(Number.isFinite(heightIn) && heightIn > 0 && heightIn <= HEIGHT_MAX)) {
    return { ok: false, error: "Height has to be a positive number of inches." }
  }

  const weightLb = input?.weightLb ?? null
  if (weightLb !== null && !(Number.isFinite(weightLb) && weightLb > 0 && weightLb <= WEIGHT_MAX)) {
    return { ok: false, error: "Weight has to be a positive number of pounds." }
  }

  const fitnessLevel =
    input?.fitnessLevel == null
      ? null
      : (FITNESS_LEVELS.find((l) => l === input.fitnessLevel) ?? undefined)
  if (fitnessLevel === undefined) return { ok: false, error: "Pick a fitness level." }

  const goalsRaw = Array.isArray(input?.mainGoals) ? input.mainGoals : []
  if (!goalsRaw.every((g) => typeof g === "string")) {
    return { ok: false, error: "Goals have to be text." }
  }
  const mainGoals = goalsRaw.map((g) => g.trim()).filter(Boolean)
  if (mainGoals.length > GOALS_MAX) {
    return { ok: false, error: `Keep it to ${GOALS_MAX} goals or fewer.` }
  }
  if (mainGoals.some((g) => g.length > GOAL_MAX)) {
    return { ok: false, error: `Keep each goal under ${GOAL_MAX} characters.` }
  }

  const calorieGoal = input?.calorieGoal ?? null
  if (!isGoal(calorieGoal, CALORIE_GOAL_MAX)) {
    return { ok: false, error: `Calorie goal has to be a whole number up to ${CALORIE_GOAL_MAX}.` }
  }

  const proteinGoalG = input?.proteinGoalG ?? null
  const carbGoalG = input?.carbGoalG ?? null
  const fatGoalG = input?.fatGoalG ?? null
  if (![proteinGoalG, carbGoalG, fatGoalG].every((g) => isGoal(g, MACRO_GOAL_MAX))) {
    return {
      ok: false,
      error: `Macro goals have to be whole numbers of grams up to ${MACRO_GOAL_MAX}.`,
    }
  }

  // Scoped by id, so a missing row means the profile was never seeded rather
  // than a silent no-op.
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .update({
      first_name: firstName,
      last_name: lastName,
      age,
      height_in: heightIn === null ? null : round2(heightIn),
      weight_lb: weightLb === null ? null : round2(weightLb),
      fitness_level: fitnessLevel,
      // `not null default '{}'` — an empty list is [], never null.
      main_goals: mainGoals,
      calorie_goal: calorieGoal,
      protein_goal_g: proteinGoalG,
      carb_goal_g: carbGoalG,
      fat_goal_g: fatGoalG,
    })
    .eq("id", writer.userId)
    .select("id")
    .maybeSingle()

  if (error) return { ok: false, error: error.message }
  if (!data) return { ok: false, error: "No profile to update yet." }

  // Bodyweight feeds the home stats and the lift triggers, and the nutrition
  // goals feed the calorie tracker, so refresh the lot.
  revalidatePath("/", "layout")

  return { ok: true }
}
