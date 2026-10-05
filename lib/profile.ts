import { connection } from "next/server"
import { dataUserId } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"
import type { FitnessLevel } from "@/lib/fitness-levels"

// Server-only: reads through the service-role client.

// Everything but first_name is nullable in the schema, and null means "not
// set" — never zero. main_goals is `not null default '{}'`, so it's always an
// array.
export type Profile = {
  id: string
  firstName: string
  lastName: string | null
  age: number | null
  heightIn: number | null
  weightLb: number | null
  fitnessLevel: FitnessLevel | null
  mainGoals: string[]
  // Daily nutrition targets: kcal, then grams.
  calorieGoal: number | null
  proteinGoalG: number | null
  carbGoalG: number | null
  fatGoalG: number | null
}

// What the settings form edits: the profile minus the id — the action derives
// that from the session, so it never travels to the client.
export type ProfileForm = Omit<Profile, "id">

export function toProfileForm(profile: Profile): ProfileForm {
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    age: profile.age,
    heightIn: profile.heightIn,
    weightLb: profile.weightLb,
    fitnessLevel: profile.fitnessLevel,
    mainGoals: profile.mainGoals,
    calorieGoal: profile.calorieGoal,
    proteinGoalG: profile.proteinGoalG,
    carbGoalG: profile.carbGoalG,
    fatGoalG: profile.fatGoalG,
  }
}

// The viewer's profile, or null if the row is missing.
export async function getProfile(): Promise<Profile | null> {
  await connection()

  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select(
      "id, first_name, last_name, age, height_in, weight_lb, fitness_level, main_goals, calorie_goal, protein_goal_g, carb_goal_g, fat_goal_g",
    )
    .eq("id", await dataUserId())
    .maybeSingle()

  if (error) throw new Error(error.message)
  if (!data) return null

  return {
    id: data.id,
    firstName: data.first_name,
    lastName: data.last_name,
    // numeric columns come back as strings over PostgREST.
    age: data.age == null ? null : Number(data.age),
    heightIn: data.height_in == null ? null : Number(data.height_in),
    weightLb: data.weight_lb == null ? null : Number(data.weight_lb),
    fitnessLevel: data.fitness_level,
    mainGoals: data.main_goals ?? [],
    calorieGoal: data.calorie_goal,
    proteinGoalG: data.protein_goal_g,
    carbGoalG: data.carb_goal_g,
    fatGoalG: data.fat_goal_g,
  }
}
