import { cache } from "react"
import { connection } from "next/server"
import { dataUserId, getViewer } from "@/lib/auth"
import { getAllExercises } from "@/lib/exercises"
import { getWorkoutLibrary, type LibraryWorkout } from "@/lib/workouts"
import { toExerciseRow, type ExerciseRow } from "@/app/components/mobile/ExerciseListCard"
import { supabaseAdmin } from "@/lib/supabase/server"
import { getRecentSessions, formatSessionDay } from "@/lib/workout-history"
import { TIME_ZONE } from "@/lib/health"
import type { MuscleGroup } from "@/lib/muscle-groups"
import type { ExerciseProgression } from "@/app/components/shared/ExerciseProgressionChart"

// Server-only: reads through the service-role client, which bypasses RLS, so
// every query scopes itself to the viewer by hand.
//
// Everything the Home screen needs that isn't already covered by
// lib/profile.ts. The data is genuinely sparse — one real session and a burst
// of seeded lifts — so each read here is written to return an honest empty
// result rather than something that needs padding to look right.

const zoneClock = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
})

// What the clock in TIME_ZONE reads at `at`, as if that reading were UTC.
function zoneWallTime(at: Date): number {
  const parts: Record<string, number> = {}
  for (const { type, value } of zoneClock.formatToParts(at)) parts[type] = Number(value)
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
}

// Weeks run Monday 00:00 to Monday 00:00 in the user's time zone, not the
// server's, matching how lib/workout-history formats dates — one convention,
// not two. `shiftWeeks` moves the result by whole weeks.
export function startOfWeek(from: Date = new Date(), shiftWeeks = 0): Date {
  const wall = new Date(zoneWallTime(from))
  const monday = Date.UTC(
    wall.getUTCFullYear(),
    wall.getUTCMonth(),
    wall.getUTCDate() - ((wall.getUTCDay() + 6) % 7) + shiftWeeks * 7,
  )

  // Back from that wall-clock midnight to the instant it happens. The second
  // pass settles a week that starts just after a daylight-saving change.
  const offsetAt = (ms: number) => zoneWallTime(new Date(ms)) - ms
  return new Date(monday - offsetAt(monday - offsetAt(monday)))
}

// ---------------------------------------------------------------------------
// Subtitle: what you last trained, and when.
// ---------------------------------------------------------------------------

// Gym shorthand. Anything not listed reads fine at full length.
const MUSCLE_SHORT: Partial<Record<MuscleGroup, string>> = {
  Biceps: "Bis",
  Triceps: "Tris",
  Shoulders: "Delts",
}

export async function getLastSessionSubtitle(): Promise<string> {
  const [session] = await getRecentSessions(1)
  if (!session) return "No workouts logged yet"

  // What was actually performed beats what the template promised, so the
  // session's own exercises come first; workout_muscles covers a session that
  // was started from a template but never logged a set.
  let muscles = rank(session.exercises.map((e) => e.muscleGroup))
  if (muscles.length === 0) muscles = await templateMuscles(session.title)

  const day = formatSessionDay(session.performedAt)
  if (muscles.length === 0) return `${session.title} · ${day}`

  const shown = muscles.slice(0, 2).map((m) => MUSCLE_SHORT[m] ?? m).join(" & ")
  const rest = muscles.length - 2

  return `${shown}${rest > 0 ? ` +${rest}` : ""} · ${day}`
}

// Most-worked group first; ties fall back to the order the exercises ran in.
function rank(groups: MuscleGroup[]): MuscleGroup[] {
  const counts = new Map<MuscleGroup, number>()
  for (const g of groups) counts.set(g, (counts.get(g) ?? 0) + 1)
  return [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!)
}

async function templateMuscles(workoutName: string): Promise<MuscleGroup[]> {
  // workouts is unique on (user_id, name), so the session title identifies one row.
  const { data, error } = await supabaseAdmin
    .from("workout_muscles")
    .select("muscles")
    .eq("user_id", await dataUserId())
    .eq("workout_name", workoutName)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return (data?.muscles as MuscleGroup[] | undefined) ?? []
}

// ---------------------------------------------------------------------------
// Stat tiles
// ---------------------------------------------------------------------------

// prs is append-only PR *history*, so a plain count over the week is exact.
export async function getPrCountThisWeek(): Promise<number> {
  await connection()

  const { count, error } = await supabaseAdmin
    .from("prs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", await dataUserId())
    .gte("achieved_at", startOfWeek().toISOString())

  if (error) throw new Error(error.message)
  return count ?? 0
}

const DAY_MS = 86_400_000

// ---------------------------------------------------------------------------
// Progression chart
// ---------------------------------------------------------------------------

export type Progressions = {
  exercises: ExerciseProgression[]
  // The exercise the chart opens on; null only when the catalog is empty.
  defaultExerciseId: string | null
}

type LiftRow = {
  exercise_id: string
  performed_at: string
  total_load_lb: string | number
}

// Two queries for the whole window — the catalog and its lifts; every
// exercise's weekly top sets are derived in memory rather than fanning out a
// query per exercise. The full set ships to the chart so switching exercises
// there needs no round trip.
//
// Default: the exercise with the most sets in the window — the catalog is
// user-created, so there may be no bench press (or any named lift) to key off.
// Ties go to the one trained most recently, then alphabetically, so the pick
// is stable between renders.
export async function getProgressions(weeks = 8): Promise<Progressions> {
  await connection()

  const now = new Date()
  const windowStart = startOfWeek(now, -(weeks - 1))

  const [catalog, logged] = await Promise.all([
    supabaseAdmin
      .from("exercises")
      .select("id, name")
      .eq("user_id", await dataUserId())
      .order("name"),
    supabaseAdmin
      .from("logged_lifts")
      .select("exercise_id, performed_at, total_load_lb")
      .eq("user_id", await dataUserId())
      .gte("performed_at", windowStart.toISOString()),
  ])

  if (catalog.error) throw new Error(catalog.error.message)
  if (logged.error) throw new Error(logged.error.message)

  const lifts = logged.data as unknown as LiftRow[]

  const weekLabels = Array.from({ length: weeks }, (_, i) => {
    const start = startOfWeek(now, i - (weeks - 1))
    return start.toLocaleDateString("en-US", {
      month: "numeric",
      day: "numeric",
      timeZone: TIME_ZONE,
    })
  })

  // Empty buckets are emitted too, so an untrained week reads as a gap — and
  // an exercise with no lifts in the window still gets a full, empty series.
  const byId = new Map<string, ExerciseProgression>(
    catalog.data.map((e) => [
      e.id,
      {
        id: e.id,
        name: e.name,
        points: weekLabels.map((week) => ({ week, load: null })),
      },
    ]),
  )

  const tally = new Map<string, { sets: number; latest: string }>()
  for (const lift of lifts) {
    const exercise = byId.get(lift.exercise_id)
    if (!exercise) continue

    const seen = tally.get(lift.exercise_id)
    if (seen) {
      seen.sets += 1
      if (lift.performed_at > seen.latest) seen.latest = lift.performed_at
    } else {
      tally.set(lift.exercise_id, { sets: 1, latest: lift.performed_at })
    }

    const index = weekIndex(new Date(lift.performed_at), windowStart)
    if (index < 0 || index >= weeks) continue

    const load = Number(lift.total_load_lb)
    const bucket = exercise.points[index]
    if (bucket.load == null || load > bucket.load) bucket.load = load
  }

  const exercises = [...byId.values()]

  // The catalog is already alphabetical and the sort is stable, so the name
  // tie-break falls out of the order — as does the first exercise when
  // nothing was lifted at all.
  const [mostTrained] = [...tally.entries()].sort(
    ([, a], [, b]) => b.sets - a.sets || b.latest.localeCompare(a.latest),
  )

  return {
    exercises,
    defaultExerciseId: mostTrained?.[0] ?? exercises[0]?.id ?? null,
  }
}

function weekIndex(at: Date, windowStart: Date) {
  // Rounded, not floored: a DST boundary inside the window makes one of these
  // spans 23 or 25 hours short of a whole number of days.
  const days = Math.round((startOfWeek(at).getTime() - windowStart.getTime()) / DAY_MS)
  return Math.round(days / 7)
}

// ---------------------------------------------------------------------------
// First-run setup
// ---------------------------------------------------------------------------

// What a new user still has to do before the app has anything to show:
// add an exercise, build a workout from exercises, then track a session.
export type SetupStep = "exercise" | "workout" | "session"

// Read from the data rather than a flag, so each prompt clears itself as soon
// as its step is done. null once a session is logged — and for the demo and
// the signed-out, who have nothing to set up.
//
// Never throws: the layout asks on every page, and a prompt that can't be
// worked out is better left off than taking the page down with it.
export const getSetupStep = cache(async (): Promise<SetupStep | null> => {
  const viewer = await getViewer()
  if (!viewer || viewer.kind === "demo") return null

  await connection()

  // One row is enough to know. Fetched rather than counted with a HEAD
  // request, whose failures come back with no message to log.
  const has = async (table: "exercises" | "workouts" | "workout_sessions") => {
    const { data, error } = await supabaseAdmin
      .from(table)
      .select("id")
      .eq("user_id", viewer.userId)
      .limit(1)

    if (error) throw new Error(`${table}: ${error.message}`)
    return data.length > 0
  }

  try {
    const [exercises, workouts, sessions] = await Promise.all([
      has("exercises"),
      has("workouts"),
      has("workout_sessions"),
    ])

    if (!exercises) return "exercise"
    if (!workouts) return "workout"
    if (!sessions) return "session"
    return null
  } catch (error) {
    console.error("Setup prompt unavailable:", error)
    return null
  }
})

// The two steps done in the library, with what its modal needs to open there.
export type LibrarySetup = {
  step: "exercise" | "workout"
  exercises: ExerciseRow[]
  workouts: LibraryWorkout[]
}

// null when there's nothing left to do in the library. Cached, as the layout's
// nav and the home banner both ask in one render.
export const getLibrarySetup = cache(async (): Promise<LibrarySetup | null> => {
  const step = await getSetupStep()
  if (step !== "exercise" && step !== "workout") return null

  try {
    const [exercises, workouts] = await Promise.all([getAllExercises(), getWorkoutLibrary()])
    return { step, exercises: exercises.map(toExerciseRow), workouts }
  } catch (error) {
    console.error("Setup prompt unavailable:", error)
    return null
  }
})
