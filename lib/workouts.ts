import { connection } from "next/server"
import { dataUserId } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"
import { formatSessionDay } from "@/lib/workout-history"
import type { MuscleGroup } from "@/lib/muscle-groups"

// Server-only: reads through the service-role client, which bypasses RLS, so
// every query scopes itself to the viewer by hand. Embedded resources need
// their own filter — the dotted form narrows the embed without dropping the
// parent rows that have none.

export type WorkoutTemplate = {
  id: string
  title: string
  // "4 exercises · last Sat, Sep 12", pre-formatted so client code never
  // imports this module.
  meta: string
  // The split that's waited longest — never done first. One per list.
  isUpNext: boolean
}

export type TrackableExercise = {
  id: string
  name: string
  muscleGroup: MuscleGroup
  countsBodyweight: boolean
  // Best lift so far, scored the way the PR trigger scores it. null before the
  // first lift, which means any logged set is a PR.
  pr: { weightLb: number; reps: number; estimated1rm: number } | null
}

export type WorkoutPlan = {
  // null for an empty workout
  workoutId: string | null
  title: string
  // Added to the load of bodyweight exercises, as the lift trigger does.
  bodyweightLb: number | null
  // The template's exercises, in order. Empty for an empty workout.
  exercises: TrackableExercise[]
  // Every exercise, for adding ones as you go.
  catalog: TrackableExercise[]
}

type TemplateRow = {
  id: string
  name: string
  workout_exercises: { count: number }[]
  workout_sessions: { performed_at: string }[]
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function getWorkoutTemplates(): Promise<WorkoutTemplate[]> {
  await connection()

  const { data, error } = await supabaseAdmin
    .from("workouts")
    .select("id, name, workout_exercises ( count ), workout_sessions ( performed_at )")
    .eq("user_id", await dataUserId())
    .eq("workout_sessions.user_id", await dataUserId())
    .order("name")

  if (error) throw new Error(error.message)

  const templates = (data as unknown as TemplateRow[]).map((row) => {
    const count = row.workout_exercises[0]?.count ?? 0
    const last = row.workout_sessions.reduce<string | null>(
      (latest, s) => (!latest || s.performed_at > latest ? s.performed_at : latest),
      null,
    )

    return {
      id: row.id,
      title: row.name,
      meta: [
        `${count} ${count === 1 ? "exercise" : "exercises"}`,
        last ? `last ${formatSessionDay(last)}` : "not done yet",
      ].join(" · "),
      last,
    }
  })

  // ISO timestamps sort as text; a split never done sorts before all of them.
  const upNext = templates.reduce<(typeof templates)[number] | null>(
    (oldest, t) => (!oldest || (t.last ?? "") < (oldest.last ?? "") ? t : oldest),
    null,
  )

  return templates.map(({ id, title, meta }) => ({ id, title, meta, isUpNext: id === upNext?.id }))
}

// A saved workout and the exercises in it, in order — for the library, where
// the list is edited rather than performed.
export type LibraryWorkout = {
  id: string
  title: string
  exerciseIds: string[]
}

export async function getWorkoutLibrary(): Promise<LibraryWorkout[]> {
  await connection()

  const { data, error } = await supabaseAdmin
    .from("workouts")
    .select("id, name, workout_exercises ( exercise_id, sort_order )")
    .eq("user_id", await dataUserId())
    .order("name")

  if (error) throw new Error(error.message)

  return (data as unknown as TemplateExercisesRow[]).map((row) => ({
    id: row.id,
    title: row.name,
    exerciseIds: orderedExerciseIds(row),
  }))
}

type TemplateExercisesRow = {
  id: string
  name: string
  workout_exercises: { exercise_id: string; sort_order: number }[]
}

function orderedExerciseIds(row: TemplateExercisesRow) {
  return [...row.workout_exercises]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((we) => we.exercise_id)
}

// "empty" or a workout id. null when the id doesn't match a workout.
export async function getWorkoutPlan(workoutId: string): Promise<WorkoutPlan | null> {
  await connection()

  const isEmpty = workoutId === "empty"
  if (!isEmpty && !UUID.test(workoutId)) return null

  const [catalog, bodyweightLb, template] = await Promise.all([
    getCatalog(),
    getBodyweight(),
    isEmpty ? null : getTemplate(workoutId),
  ])

  if (!isEmpty && !template) return null

  const byId = new Map(catalog.map((e) => [e.id, e]))

  return {
    workoutId: template?.id ?? null,
    title: template?.name ?? "Empty workout",
    bodyweightLb,
    exercises: (template?.exerciseIds ?? []).flatMap((id) => byId.get(id) ?? []),
    catalog,
  }
}

async function getTemplate(id: string) {
  const { data, error } = await supabaseAdmin
    .from("workouts")
    .select("id, name, workout_exercises ( exercise_id, sort_order )")
    .eq("id", id)
    .eq("user_id", await dataUserId())
    .maybeSingle()

  if (error) throw new Error(error.message)
  if (!data) return null

  const row = data as unknown as TemplateExercisesRow

  return {
    id: row.id,
    name: row.name,
    exerciseIds: orderedExerciseIds(row),
  }
}

async function getCatalog(): Promise<TrackableExercise[]> {
  // Read prs rather than exercise_stats: the view rounds estimated_1rm, and a
  // rounded-down best would let a tie show as a PR here.
  const [exercises, prs] = await Promise.all([
    supabaseAdmin
      .from("exercises")
      .select("id, name, muscle_group, counts_bodyweight")
      .eq("user_id", await dataUserId())
      .order("muscle_group")
      .order("name"),
    supabaseAdmin
      .from("prs")
      .select("exercise_id, weight_lb, reps, estimated_1rm")
      .eq("user_id", await dataUserId())
      .order("estimated_1rm", { ascending: false }),
  ])

  if (exercises.error) throw new Error(exercises.error.message)
  if (prs.error) throw new Error(prs.error.message)

  // Sorted best first, so the first row per exercise is its PR.
  const best = new Map<string, TrackableExercise["pr"]>()
  for (const pr of prs.data) {
    if (best.has(pr.exercise_id)) continue
    best.set(pr.exercise_id, {
      weightLb: Number(pr.weight_lb),
      reps: pr.reps,
      estimated1rm: Number(pr.estimated_1rm),
    })
  }

  return exercises.data.map((e) => ({
    id: e.id,
    name: e.name,
    muscleGroup: e.muscle_group,
    countsBodyweight: e.counts_bodyweight,
    pr: best.get(e.id) ?? null,
  }))
}

async function getBodyweight() {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("weight_lb")
    .eq("id", await dataUserId())
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data?.weight_lb == null ? null : Number(data.weight_lb)
}
