import { dataUserId } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"
import { getProfile } from "@/lib/profile"
import { getRecentSessions, type WorkoutSession } from "@/lib/workout-history"
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/muscle-groups"
import {
  formatDuration,
  getHealthDays,
  getLastMeal,
  TIME_ZONE,
  type HealthDay,
} from "@/lib/health"

// Server-only: reads through the service-role client.
//
// What the coach knows about your training and health, rebuilt from the
// database and Fitbit on every request rather than stored — so it can't drift from what was actually logged.
// It's deliberately a summary: per-set history for one exercise or one session
// is fetched on demand by the tools in lib/coach/tools.ts, which keeps this the
// same size however long you've been logging.

const RECENT_SESSIONS = 5
const WINDOW_DAYS = 28
const HEALTH_DAYS = 7
const DAY_MS = 86_400_000

type StatRow = {
  name: string
  muscle_group: MuscleGroup
  equipment: string
  counts_bodyweight: boolean
  is_favorite: boolean
  pr_weight_lb: string | number | null
  pr_reps: number | null
  pr_estimated_1rm: string | number | null
  pr_achieved_at: string | null
  latest_performed_at: string | null
}

type TemplateRow = {
  name: string
  workout_exercises: {
    sort_order: number
    target_sets: number | null
    target_reps: number | null
    exercises: { name: string; muscle_group: MuscleGroup }
  }[]
}

const grams = (value: number | null) => (value == null ? "not set" : `${value} g`)

export async function buildSnapshot(): Promise<string> {
  const since = new Date(Date.now() - WINDOW_DAYS * DAY_MS).toISOString()

  const [profile, sessions, health, lastMeal, stats, templates, sessionCount, prCount] =
    await Promise.all([
      getProfile(),
      getRecentSessions(RECENT_SESSIONS),
      getHealthDays(HEALTH_DAYS),
      getLastMeal(),
      supabaseAdmin
        .from("exercise_stats")
        .select(
          "name, muscle_group, equipment, counts_bodyweight, is_favorite, pr_weight_lb, pr_reps, pr_estimated_1rm, pr_achieved_at, latest_performed_at",
        )
        .eq("user_id", await dataUserId())
        .order("name"),
      supabaseAdmin
        .from("workouts")
        .select(
          "name, workout_exercises ( sort_order, target_sets, target_reps, exercises ( name, muscle_group ) )",
        )
        .eq("user_id", await dataUserId())
        .order("name"),
      supabaseAdmin
        .from("workout_sessions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", await dataUserId())
        .gte("performed_at", since),
      supabaseAdmin
        .from("prs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", await dataUserId())
        .gte("achieved_at", since),
    ])

  for (const result of [stats, templates, sessionCount, prCount]) {
    if (result.error) throw new Error(result.error.message)
  }

  const lines: string[] = [`# Training snapshot — ${day(new Date().toISOString())}`, ""]

  lines.push("## Profile")
  if (profile) {
    lines.push(
      `- Name: ${[profile.firstName, profile.lastName].filter(Boolean).join(" ")}`,
      `- Age: ${profile.age ?? "not set"}`,
      `- Height: ${profile.heightIn == null ? "not set" : `${profile.heightIn} in`}`,
      `- Bodyweight: ${profile.weightLb == null ? "not set" : `${profile.weightLb} lb`}`,
      `- Level: ${profile.fitnessLevel ?? "not set"}`,
      `- Goals: ${profile.mainGoals.length > 0 ? profile.mainGoals.join("; ") : "none set"}`,
      `- Daily calorie goal: ${profile.calorieGoal == null ? "not set" : `${profile.calorieGoal} kcal`}`,
      `- Daily macro goals: protein ${grams(profile.proteinGoalG)}, carbs ${grams(profile.carbGoalG)}, fat ${grams(profile.fatGoalG)}`,
    )
  } else {
    lines.push("- No profile on record.")
  }

  lines.push(
    "",
    `## Last ${WINDOW_DAYS} days`,
    `- Sessions: ${sessionCount.count ?? 0}`,
    `- PRs: ${prCount.count ?? 0}`,
    "",
    `## Most recent sessions (up to ${RECENT_SESSIONS}, newest first)`,
  )
  if (sessions.length === 0) lines.push("None logged yet.")
  for (const session of sessions) lines.push(...sessionLines(session))

  lines.push(
    "",
    `## Health — last ${HEALTH_DAYS} days from Fitbit, newest first`,
    "Nutrition is only what was logged by hand in Fitbit, so a day with nothing logged is unknown, not zero. Sleep is the night that ended that morning.",
  )
  if (health) {
    lines.push(...health.map(healthLine))
    if (lastMeal) {
      const items = lastMeal.items.map((i) => `${i.name} (${i.calories} kcal)`).join(", ")
      lines.push(
        `Last meal logged today: ${lastMeal.meal} at ${lastMeal.time}, ${lastMeal.calories} kcal — ${items}`,
      )
    }
  } else {
    lines.push("Unavailable right now — Fitbit isn't connected or couldn't be reached.")
  }

  lines.push("", "## Workout templates (exercises in order, with target sets × reps where set)")
  const templateRows = templates.data as unknown as TemplateRow[]
  if (templateRows.length === 0) lines.push("None saved.")
  for (const t of templateRows) lines.push(templateLine(t))

  lines.push(
    "",
    "## Exercises and current PRs",
    "PR = best estimated 1RM (Epley). Bodyweight exercises count bodyweight in the 1RM; their load is shown as added weight.",
  )
  const statRows = stats.data as unknown as StatRow[]
  for (const group of MUSCLE_GROUPS) {
    const rows = statRows.filter((r) => r.muscle_group === group)
    if (rows.length === 0) continue
    lines.push(`### ${group}`)
    for (const r of rows) lines.push(statLine(r))
  }

  return lines.join("\n")
}

// A session as the coach sees it: the header carries the id that get_session
// takes, then one line per exercise with its top set.
export function sessionLines(session: WorkoutSession): string[] {
  const header = [
    `### ${day(session.performedAt)} — ${session.title}`,
    session.durationMinutes ? `${session.durationMinutes} min` : null,
    `${session.setCount} sets`,
    session.prCount > 0 ? `${session.prCount} PR${session.prCount === 1 ? "" : "s"}` : null,
    `id ${session.id}`,
  ]
    .filter(Boolean)
    .join(" · ")

  return [
    header,
    ...(session.notes ? [`Notes: ${session.notes}`] : []),
    ...session.exercises.map(
      (e) =>
        `- ${e.name} (${e.muscleGroup}): top ${e.top}, ${e.sets.length} set${e.sets.length === 1 ? "" : "s"}${e.isPr ? " — PR" : ""}`,
    ),
  ]
}

// One whole session: the header and notes, then every set.
export function sessionDetail(session: WorkoutSession): string {
  return [
    ...sessionLines(session).slice(0, session.notes ? 2 : 1),
    ...session.exercises.flatMap((e) => [
      `${e.name} (${e.muscleGroup})`,
      ...e.sets.map((s) => `  set ${s.n}: ${s.weight} × ${s.reps}${s.isPr ? " — PR" : ""}`),
    ]),
  ].join("\n")
}

function templateLine(t: TemplateRow) {
  const exercises = [...t.workout_exercises].sort((a, b) => a.sort_order - b.sort_order)
  if (exercises.length === 0) return `- ${t.name}: no exercises`

  const muscles = MUSCLE_GROUPS.filter((g) => exercises.some((e) => e.exercises.muscle_group === g))
  const list = exercises.map((e) => {
    const target =
      e.target_sets && e.target_reps
        ? ` ${e.target_sets}×${e.target_reps}`
        : e.target_sets
          ? ` ${e.target_sets} sets`
          : ""
    return `${e.exercises.name}${target}`
  })
  return `- ${t.name} (${muscles.join(", ")}): ${list.join(", ")}`
}

// One day of Fitbit data, as the snapshot and get_health_days both show it.
export function healthLine(d: HealthDay) {
  const n = d.nutrition
  const logged = n.calories > 0 || n.protein > 0 || n.carbs > 0 || n.fat > 0

  return [
    `- ${d.date}${d.isToday ? " (today, still in progress)" : ""}: ${
      logged
        ? `ate ${n.calories} kcal, protein ${n.protein} g, carbs ${n.carbs} g, fat ${n.fat} g`
        : "no food logged"
    }`,
    `${d.steps} steps, ${d.activeMinutes} active min`,
    d.sleep
      ? `slept ${formatDuration(d.sleep.minutesAsleep)} (${d.sleep.bedtime} to ${d.sleep.wakeTime})`
      : "no sleep recorded",
  ].join(" · ")
}

function statLine(r: StatRow) {
  const tags = [r.equipment, r.is_favorite ? "favorite" : null].filter(Boolean).join(", ")

  if (r.pr_reps == null) return `- ${r.name} (${tags}): never logged`

  const pr = `${formatLoad(Number(r.pr_weight_lb), r.counts_bodyweight)} × ${r.pr_reps}`
  return `- ${r.name} (${tags}): PR ${pr}, est. 1RM ${Number(r.pr_estimated_1rm)} lb on ${day(r.pr_achieved_at!)}; last trained ${day(r.latest_performed_at!)}`
}

// Bodyweight exercises show added load ("+45 lb"), or "BW" with none — the
// same shape lib/workout-history uses for a set.
export function formatLoad(weightLb: number, countsBodyweight: boolean) {
  if (!countsBodyweight) return `${weightLb} lb`
  return weightLb > 0 ? `+${weightLb} lb` : "BW"
}

// YYYY-MM-DD in the user's time zone, matching lib/workout-history.
export function day(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: TIME_ZONE })
}
