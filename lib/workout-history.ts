import { connection } from "next/server"
import { dataUserId } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"
import type { MuscleGroup } from "@/lib/muscle-groups"
import { TIME_ZONE } from "@/lib/health"

// Server-only: reads through the service-role client.
//
// One query per screen. A session embeds its template name and every set, each
// set embeds its exercise and — through prs.logged_lift_id, which is unique —
// the PR row it earned, if any. So PR flags come straight from the trigger's
// history rather than being recomputed here.

const SESSION_SELECT = `
  id, performed_at, duration_minutes, notes,
  workouts ( name ),
  logged_lifts (
    id, exercise_id, set_number, weight_lb, reps, performed_at,
    exercises ( name, muscle_group, counts_bodyweight, is_favorite ),
    prs ( id )
  )
`

type LiftRow = {
  id: string
  exercise_id: string
  set_number: number
  weight_lb: string | number
  reps: number
  performed_at: string
  exercises: {
    name: string
    muscle_group: MuscleGroup
    counts_bodyweight: boolean
    is_favorite: boolean
  }
  prs: { id: string } | { id: string }[] | null
}

type SessionRow = {
  id: string
  performed_at: string
  duration_minutes: number | null
  notes: string | null
  workouts: { name: string } | null
  logged_lifts: LiftRow[]
}

export type WorkoutSet = {
  id: string
  n: number
  weight: string
  reps: number
  isPr: boolean
}

export type WorkoutExercise = {
  id: string
  name: string
  muscleGroup: MuscleGroup
  isFavorite: boolean
  top: string
  isPr: boolean
  sets: WorkoutSet[]
}

export type WorkoutSession = {
  id: string
  title: string
  // Logged without a saved workout behind it.
  isUntitled: boolean
  performedAt: string
  durationMinutes: number | null
  notes: string | null
  setCount: number
  prCount: number
  exercises: WorkoutExercise[]
}

export async function getRecentSessions(limit?: number) {
  await connection()

  let query = supabaseAdmin
    .from("workout_sessions")
    .select(SESSION_SELECT)
    .eq("user_id", await dataUserId())
    .eq("logged_lifts.user_id", await dataUserId())
    .order("performed_at", { ascending: false })

  if (limit) query = query.limit(limit)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  return (data as unknown as SessionRow[]).map(toSession)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function getSession(id: string) {
  await connection()

  // A malformed id would make Postgres throw; treat it as not found instead.
  if (!UUID.test(id)) return null

  const { data, error } = await supabaseAdmin
    .from("workout_sessions")
    .select(SESSION_SELECT)
    .eq("id", id)
    .eq("user_id", await dataUserId())
    .eq("logged_lifts.user_id", await dataUserId())
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data ? toSession(data as unknown as SessionRow) : null
}

function toSession(row: SessionRow): WorkoutSession {
  const lifts = [...row.logged_lifts].sort(
    (a, b) =>
      a.performed_at.localeCompare(b.performed_at) || a.set_number - b.set_number,
  )

  // Group sets by exercise, in the order the exercises were first performed.
  const byExercise = new Map<string, LiftRow[]>()
  for (const lift of lifts) {
    const group = byExercise.get(lift.exercise_id)
    if (group) group.push(lift)
    else byExercise.set(lift.exercise_id, [lift])
  }

  const exercises = [...byExercise.entries()].map(([exerciseId, sets]) => {
    const { name, muscle_group, counts_bodyweight, is_favorite } = sets[0].exercises
    const isPr = sets.some(hasPr)

    // Heaviest set, reps breaking ties.
    const top = sets.reduce((best, s) =>
      Number(s.weight_lb) > Number(best.weight_lb) ||
      (Number(s.weight_lb) === Number(best.weight_lb) && s.reps > best.reps)
        ? s
        : best,
    )

    return {
      id: exerciseId,
      name,
      muscleGroup: muscle_group,
      isFavorite: is_favorite,
      top: `${formatLoad(Number(top.weight_lb), counts_bodyweight)} × ${top.reps}`,
      isPr,
      sets: sets.map((s, i) => ({
        id: s.id,
        n: i + 1,
        weight: formatWeight(Number(s.weight_lb), counts_bodyweight),
        reps: s.reps,
        isPr: hasPr(s),
      })),
    }
  })

  return {
    id: row.id,
    title: row.workouts?.name ?? "Workout",
    isUntitled: row.workouts === null,
    performedAt: row.performed_at,
    durationMinutes: row.duration_minutes,
    notes: row.notes?.trim() || null,
    setCount: lifts.length,
    prCount: exercises.filter((e) => e.isPr).length,
    exercises,
  }
}

function hasPr(lift: LiftRow) {
  return Array.isArray(lift.prs) ? lift.prs.length > 0 : lift.prs !== null
}

// Bodyweight exercises show added load ("+45"), or "BW" with none.
function formatLoad(weight: number, countsBodyweight: boolean) {
  if (!countsBodyweight) return String(weight)
  return weight > 0 ? `+${weight}` : "BW"
}

function formatWeight(weight: number, countsBodyweight: boolean) {
  const load = formatLoad(weight, countsBodyweight)
  return load === "BW" ? load : `${load} lb`
}

// Dates format in the user's time zone, not the server's — a UTC host would
// otherwise put an evening workout on the next day.
export function formatSessionDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: TIME_ZONE,
  })
}

export function formatSessionDate(iso: string) {
  const time = new Date(iso)
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE })
    .toLowerCase()
  return `${formatSessionDay(iso)} · ${time}`
}

export function formatSessionMonth(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: TIME_ZONE,
  })
}

export function formatDuration(minutes: number | null) {
  return minutes ? `${minutes} min` : "—"
}

// A session with its dates pre-formatted, for client components — they can't
// import this module's formatters.
export type SessionView = WorkoutSession & {
  day: string
  date: string
  month: string
  duration: string
  // "Mon", "28", "Sep" and "8:15 PM" — the pieces of the progress modal's row.
  weekday: string
  dayOfMonth: string
  monthShort: string
  time: string
}

export function toSessionView(session: WorkoutSession): SessionView {
  const at = new Date(session.performedAt)
  return {
    ...session,
    day: formatSessionDay(session.performedAt),
    date: formatSessionDate(session.performedAt),
    month: formatSessionMonth(session.performedAt),
    duration: formatDuration(session.durationMinutes),
    weekday: at.toLocaleDateString("en-US", { weekday: "short", timeZone: TIME_ZONE }),
    dayOfMonth: at.toLocaleDateString("en-US", { day: "numeric", timeZone: TIME_ZONE }),
    monthShort: at.toLocaleDateString("en-US", { month: "short", timeZone: TIME_ZONE }),
    time: at.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: TIME_ZONE,
    }),
  }
}
