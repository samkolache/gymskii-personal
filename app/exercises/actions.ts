"use server"

import { revalidatePath } from "next/cache"
import { requireWriter } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/muscle-groups"
import { EQUIPMENT_TYPES, type EquipmentType } from "@/lib/equipment"

export type CreateExerciseInput = {
  name: string
  muscleGroup: MuscleGroup
  equipment: EquipmentType
  countsBodyweight: boolean
  isFavorite: boolean
}

export type CreateExerciseResult =
  | { ok: true; exerciseId: string }
  | { ok: false; error: string }

export type CreateWorkoutInput = {
  title: string
  // In the order they'll be performed.
  exerciseIds: string[]
}

export type CreateWorkoutResult =
  | { ok: true; workoutId: string }
  | { ok: false; error: string }

export type ToggleFavoriteResult = { ok: true } | { ok: false; error: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const NAME_MAX = 80
const WORKOUT_EXERCISES_MAX = 60

// Postgres unique_violation. Both exercises and workouts are unique per
// (user_id, name), so a repeated name comes back as this rather than a
// validation failure we could have caught up front.
const UNIQUE_VIOLATION = "23505"

// Checks an exercise's fields against the schema's constraints and maps them
// to its columns — shared by create and update.
function exerciseColumns(input: CreateExerciseInput) {
  const name = typeof input?.name === "string" ? input.name.trim() : ""
  if (!name) return { ok: false, error: "Give the exercise a name." } as const
  if (name.length > NAME_MAX) {
    return { ok: false, error: `Keep the name under ${NAME_MAX} characters.` } as const
  }

  const muscleGroup = MUSCLE_GROUPS.find((g) => g === input?.muscleGroup)
  if (!muscleGroup) return { ok: false, error: "Pick a muscle group." } as const

  const equipment = EQUIPMENT_TYPES.find((t) => t === input?.equipment)
  if (!equipment) return { ok: false, error: "Pick an equipment type." } as const

  return {
    ok: true,
    columns: {
      name,
      muscle_group: muscleGroup,
      equipment,
      counts_bodyweight: input?.countsBodyweight === true,
      is_favorite: input?.isFavorite === true,
    },
  } as const
}

const duplicateName = (name: string) =>
  ({ ok: false, error: `You already have an exercise called "${name}".` }) as const

// Server Actions are reachable by direct POST, so everything is re-checked
// here against the schema's constraints. The service-role client bypasses RLS,
// so the signed-in check is the only thing standing between a visitor and a
// write.
export async function createExercise(
  input: CreateExerciseInput,
): Promise<CreateExerciseResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  const checked = exerciseColumns(input)
  if (!checked.ok) return checked

  const { data, error } = await supabaseAdmin
    .from("exercises")
    .insert({ user_id: writer.userId, ...checked.columns })
    .select("id")
    .single()

  if (error) {
    if (error.code === UNIQUE_VIOLATION) return duplicateName(checked.columns.name)
    return { ok: false, error: error.message }
  }

  // The library, the workout builder's catalog and the progress views all read this.
  revalidatePath("/", "layout")

  return { ok: true, exerciseId: data.id }
}

export type UpdateExerciseResult = { ok: true } | { ok: false; error: string }

// Edits the exercise in place, so logged sessions pick up the new name and
// details too.
export async function updateExercise(
  exerciseId: string,
  input: CreateExerciseInput,
): Promise<UpdateExerciseResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  if (!UUID.test(String(exerciseId))) return { ok: false, error: "Unknown exercise." }

  const checked = exerciseColumns(input)
  if (!checked.ok) return checked

  // Scoped by user_id as well as id, so the filter is the ownership check.
  const { data, error } = await supabaseAdmin
    .from("exercises")
    .update(checked.columns)
    .eq("id", exerciseId)
    .eq("user_id", writer.userId)
    .select("id")
    .maybeSingle()

  if (error) {
    if (error.code === UNIQUE_VIOLATION) return duplicateName(checked.columns.name)
    return { ok: false, error: error.message }
  }
  if (!data) return { ok: false, error: "Unknown exercise." }

  revalidatePath("/", "layout")

  return { ok: true }
}

export async function createWorkout(
  input: CreateWorkoutInput,
): Promise<CreateWorkoutResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  const title = typeof input?.title === "string" ? input.title.trim() : ""
  if (!title) return { ok: false, error: "Give the workout a name." }
  if (title.length > NAME_MAX) {
    return { ok: false, error: `Keep the name under ${NAME_MAX} characters.` }
  }

  const exerciseIds = Array.isArray(input?.exerciseIds) ? input.exerciseIds : []
  if (exerciseIds.length === 0) return { ok: false, error: "Add at least one exercise." }
  if (exerciseIds.length > WORKOUT_EXERCISES_MAX) {
    return { ok: false, error: `A workout tops out at ${WORKOUT_EXERCISES_MAX} exercises.` }
  }
  if (!exerciseIds.every((id) => UUID.test(String(id)))) {
    return { ok: false, error: "Unknown exercise." }
  }
  // workout_exercises is unique on (workout_id, exercise_id), so a repeat
  // would fail the insert halfway through.
  if (new Set(exerciseIds).size !== exerciseIds.length) {
    return { ok: false, error: "That workout lists the same exercise twice." }
  }

  // Every exercise must be one the user actually has — a short count means
  // one is missing or belongs to somebody else.
  const { data: known, error: knownError } = await supabaseAdmin
    .from("exercises")
    .select("id")
    .eq("user_id", writer.userId)
    .in("id", exerciseIds)

  if (knownError) return { ok: false, error: knownError.message }
  if (known.length !== exerciseIds.length) return { ok: false, error: "Unknown exercise." }

  const { data: workout, error: workoutError } = await supabaseAdmin
    .from("workouts")
    .insert({ user_id: writer.userId, name: title })
    .select("id")
    .single()

  if (workoutError) {
    if (workoutError.code === UNIQUE_VIOLATION) {
      return { ok: false, error: `You already have a workout called "${title}".` }
    }
    return { ok: false, error: workoutError.message }
  }

  // sort_order is checked > 0, so the list is 1-based.
  const { error: rowsError } = await supabaseAdmin.from("workout_exercises").insert(
    exerciseIds.map((exerciseId, i) => ({
      workout_id: workout.id,
      exercise_id: exerciseId,
      sort_order: i + 1,
    })),
  )

  if (rowsError) {
    // No transactions over PostgREST, so undo the workout by hand rather than
    // leaving an empty template behind.
    await supabaseAdmin.from("workouts").delete().eq("id", workout.id)
    return { ok: false, error: rowsError.message }
  }

  revalidatePath("/", "layout")

  return { ok: true, workoutId: workout.id }
}

export type EditWorkoutResult = { ok: true } | { ok: false; error: string }

// Appends to the end of the workout.
export async function addExerciseToWorkout(
  workoutId: string,
  exerciseId: string,
): Promise<EditWorkoutResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  if (!UUID.test(String(workoutId))) return { ok: false, error: "Unknown workout." }
  if (!UUID.test(String(exerciseId))) return { ok: false, error: "Unknown exercise." }

  // Both lookups are scoped by user_id, so they double as the ownership check.
  const [workout, exercise] = await Promise.all([
    supabaseAdmin
      .from("workouts")
      .select("id, workout_exercises ( sort_order )")
      .eq("id", workoutId)
      .eq("user_id", writer.userId)
      .maybeSingle(),
    supabaseAdmin
      .from("exercises")
      .select("id")
      .eq("id", exerciseId)
      .eq("user_id", writer.userId)
      .maybeSingle(),
  ])

  if (workout.error) return { ok: false, error: workout.error.message }
  if (exercise.error) return { ok: false, error: exercise.error.message }
  if (!workout.data) return { ok: false, error: "Unknown workout." }
  if (!exercise.data) return { ok: false, error: "Unknown exercise." }

  const orders = workout.data.workout_exercises as { sort_order: number }[]
  if (orders.length >= WORKOUT_EXERCISES_MAX) {
    return { ok: false, error: `A workout tops out at ${WORKOUT_EXERCISES_MAX} exercises.` }
  }

  // Past the current last one rather than count + 1: removals leave gaps.
  const sortOrder = orders.reduce((max, row) => Math.max(max, row.sort_order), 0) + 1

  const { error } = await supabaseAdmin
    .from("workout_exercises")
    .insert({ workout_id: workoutId, exercise_id: exerciseId, sort_order: sortOrder })

  if (error) {
    if (error.code === UNIQUE_VIOLATION) {
      return { ok: false, error: "That exercise is already in this workout." }
    }
    return { ok: false, error: error.message }
  }

  revalidatePath("/", "layout")

  return { ok: true }
}

// Takes the exercise out of the workout only — the exercise itself, and
// everything logged against it, stays.
export async function removeExerciseFromWorkout(
  workoutId: string,
  exerciseId: string,
): Promise<EditWorkoutResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  if (!UUID.test(String(workoutId))) return { ok: false, error: "Unknown workout." }
  if (!UUID.test(String(exerciseId))) return { ok: false, error: "Unknown exercise." }

  // workout_exercises has no user_id, so ownership is checked on the workout.
  const { data: workout, error: workoutError } = await supabaseAdmin
    .from("workouts")
    .select("id")
    .eq("id", workoutId)
    .eq("user_id", writer.userId)
    .maybeSingle()

  if (workoutError) return { ok: false, error: workoutError.message }
  if (!workout) return { ok: false, error: "Unknown workout." }

  const { error } = await supabaseAdmin
    .from("workout_exercises")
    .delete()
    .eq("workout_id", workoutId)
    .eq("exercise_id", exerciseId)

  if (error) return { ok: false, error: error.message }

  revalidatePath("/", "layout")

  return { ok: true }
}

export async function setExerciseFavorite(
  exerciseId: string,
  isFavorite: boolean,
): Promise<ToggleFavoriteResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  if (!UUID.test(String(exerciseId))) return { ok: false, error: "Unknown exercise." }

  // Scoped by user_id as well as id, so the filter itself is the ownership
  // check — a row that isn't theirs simply doesn't match.
  const { data, error } = await supabaseAdmin
    .from("exercises")
    .update({ is_favorite: isFavorite === true })
    .eq("id", exerciseId)
    .eq("user_id", writer.userId)
    .select("id")
    .maybeSingle()

  if (error) return { ok: false, error: error.message }
  if (!data) return { ok: false, error: "Unknown exercise." }

  // The progress views list favorites.
  revalidatePath("/", "layout")

  return { ok: true }
}

export type DeleteResult = { ok: true } | { ok: false; error: string }

// Postgres foreign_key_violation: something still points at the row.
const FOREIGN_KEY_VIOLATION = "23503"

// Deletes the template only. Sessions already logged from it keep their own
// title and sets.
export async function deleteWorkout(workoutId: string): Promise<DeleteResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  if (!UUID.test(String(workoutId))) return { ok: false, error: "Unknown workout." }

  // workout_exercises has no user_id, so ownership is checked on the workout
  // before its rows are touched.
  const { data: workout, error: workoutError } = await supabaseAdmin
    .from("workouts")
    .select("id")
    .eq("id", workoutId)
    .eq("user_id", writer.userId)
    .maybeSingle()

  if (workoutError) return { ok: false, error: workoutError.message }
  if (!workout) return { ok: false, error: "Unknown workout." }

  const { error: linksError } = await supabaseAdmin
    .from("workout_exercises")
    .delete()
    .eq("workout_id", workoutId)

  if (linksError) return { ok: false, error: linksError.message }

  const { error } = await supabaseAdmin
    .from("workouts")
    .delete()
    .eq("id", workoutId)
    .eq("user_id", writer.userId)

  if (error) return { ok: false, error: error.message }

  revalidatePath("/", "layout")

  return { ok: true }
}

// Only an exercise with nothing logged against it can go: deleting one with
// history would take its sets and PRs out of past sessions. It comes out of
// any workout it was in.
export async function deleteExercise(exerciseId: string): Promise<DeleteResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  if (!UUID.test(String(exerciseId))) return { ok: false, error: "Unknown exercise." }

  const { data: exercise, error: exerciseError } = await supabaseAdmin
    .from("exercises")
    .select("id")
    .eq("id", exerciseId)
    .eq("user_id", writer.userId)
    .maybeSingle()

  if (exerciseError) return { ok: false, error: exerciseError.message }
  if (!exercise) return { ok: false, error: "Unknown exercise." }

  const hasHistory = { ok: false, error: "This exercise has logged sets, so it can't be deleted." } as const

  const { count, error: liftsError } = await supabaseAdmin
    .from("logged_lifts")
    .select("exercise_id", { count: "exact", head: true })
    .eq("exercise_id", exerciseId)
    .eq("user_id", writer.userId)

  if (liftsError) return { ok: false, error: liftsError.message }
  if (count) return hasHistory

  // The exercise is theirs, so every workout it sits in is too.
  const { error: linksError } = await supabaseAdmin
    .from("workout_exercises")
    .delete()
    .eq("exercise_id", exerciseId)

  if (linksError) return { ok: false, error: linksError.message }

  const { error } = await supabaseAdmin
    .from("exercises")
    .delete()
    .eq("id", exerciseId)
    .eq("user_id", writer.userId)

  if (error) return error.code === FOREIGN_KEY_VIOLATION ? hasHistory : { ok: false, error: error.message }

  revalidatePath("/", "layout")

  return { ok: true }
}
