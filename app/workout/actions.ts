"use server"

import { revalidatePath } from "next/cache"
import { requireWriter } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"

export type LoggedSet = {
  exerciseId: string
  weightLb: number
  reps: number
}

export type SaveWorkoutInput = {
  workoutId: string | null
  startedAt: string
  // null when it isn't known, which saves the workout without a duration.
  durationSeconds: number | null
  notes: string
  sets: LoggedSet[]
}

// isDatabaseError separates "Postgres or the connection failed", where the write
// may have gone through, from a reason we worked out ourselves.
type WriteFailure = { ok: false; error: string; isDatabaseError?: boolean }

// prCount is null when the workout was saved but its PRs couldn't be counted.
export type SaveWorkoutResult =
  | { ok: true; sessionId: string; prCount: number | null }
  | WriteFailure

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const databaseError = ({ message }: { message: string }) =>
  ({ ok: false, error: message, isDatabaseError: true }) as const

export async function saveWorkout(input: SaveWorkoutInput): Promise<SaveWorkoutResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  const sets = Array.isArray(input?.sets) ? input.sets : []
  if (sets.length === 0) return { ok: false, error: "Log at least one exercise first." }

  if (input.workoutId !== null && !UUID.test(String(input.workoutId))) {
    return { ok: false, error: "Unknown workout." }
  }

  const validSets = sets.every(
    (s) =>
      UUID.test(String(s?.exerciseId)) &&
      Number.isFinite(s.weightLb) &&
      s.weightLb >= 0 &&
      s.weightLb <= 9999.99 &&
      Number.isInteger(s.reps) &&
      s.reps >= 1 &&
      s.reps <= 200,
  )
  if (!validSets) return { ok: false, error: "Some sets have invalid numbers." }

  const startedAt = new Date(input.startedAt)
  if (Number.isNaN(startedAt.getTime())) return { ok: false, error: "Invalid start time." }

  const durationMinutes =
    input.durationSeconds === null
      ? null
      : Math.max(1, Math.round((Number(input.durationSeconds) || 0) / 60))
  const notes = typeof input.notes === "string" ? input.notes.trim().slice(0, 2000) : ""

  
  const exerciseIds = [...new Set(sets.map((s) => s.exerciseId))]
  const { data: known, error: knownError } = await supabaseAdmin
    .from("exercises")
    .select("id")
    .eq("user_id", writer.userId)
    .in("id", exerciseIds)

  if (knownError) return databaseError(knownError)
  if (known.length !== exerciseIds.length) {
    return { ok: false, error: "Unknown exercise." }
  }

  // Scoped by user_id, so a template that belongs to somebody else doesn't match.
  if (input.workoutId !== null) {
    const { data: workout, error: workoutError } = await supabaseAdmin
      .from("workouts")
      .select("id")
      .eq("id", input.workoutId)
      .eq("user_id", writer.userId)
      .maybeSingle()

    if (workoutError) return databaseError(workoutError)
    if (!workout) return { ok: false, error: "Unknown workout." }
  }

  const { data: session, error: sessionError } = await supabaseAdmin
    .from("workout_sessions")
    .insert({
      user_id: writer.userId,
      workout_id: input.workoutId,
      performed_at: startedAt.toISOString(),
      duration_minutes: durationMinutes,
      notes: notes || null,
    })
    .select("id")
    .single()

  if (sessionError) return databaseError(sessionError)

  // One row per set. The lift triggers fill user_id and bodyweight, and record
  // any PRs.
  const { data: lifts, error: liftsError } = await supabaseAdmin
    .from("logged_lifts")
    .insert(
      sets.map((s, i) => ({
        exercise_id: s.exerciseId,
        session_id: session.id,
        // 1, 2, 3 within each exercise.
        set_number: sets.slice(0, i + 1).filter((o) => o.exerciseId === s.exerciseId).length,
        weight_lb: s.weightLb,
        reps: s.reps,
      })),
    )
    .select("id")

  if (liftsError) {
    // No transactions over PostgREST, so undo the session by hand.
    await supabaseAdmin.from("workout_sessions").delete().eq("id", session.id)
    return databaseError(liftsError)
  }

  const { count, error: countError } = await supabaseAdmin
    .from("prs")
    .select("id", { count: "exact", head: true })
    .in(
      "logged_lift_id",
      lifts.map((l) => l.id),
    )

  // Home, progress and history all read this data.
  revalidatePath("/", "layout")

  return { ok: true, sessionId: session.id, prCount: countError ? null : count }
}

export type DeleteWorkoutSessionResult = { ok: true } | WriteFailure

// PostgREST's "no such function" — the database is behind the code.
const UNKNOWN_FUNCTION = "PGRST202"

// Deletes one logged workout and every set in it. The delete runs in a
// database function (supabase/0008_delete_workout_session.sql) so the PRs of
// the exercises it touched are rebuilt in the same transaction.
export async function deleteWorkoutSession(sessionId: string): Promise<DeleteWorkoutSessionResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  if (!UUID.test(String(sessionId))) return { ok: false, error: "Unknown workout." }

  // The function scopes the delete to p_user_id, so that's the ownership check.
  const { data: deleted, error } = await supabaseAdmin.rpc("delete_workout_session", {
    p_session_id: sessionId,
    p_user_id: writer.userId,
  })

  if (error) {
    if (error.code === UNKNOWN_FUNCTION) {
      return { ok: false, error: "Deleting workouts needs migration 0008 run on the database." }
    }
    return databaseError(error)
  }
  if (!deleted) return { ok: false, error: "That workout no longer exists." }

  // Home, progress and history all read this data.
  revalidatePath("/", "layout")

  return { ok: true }
}

export type SetNumbers = { weightLb: number; reps: number }

export type BestSet = SetNumbers & { estimated1rm: number }

// What a correction did to the PRs of the set's exercise. "Others" are the
// exercise's other sets.
export type PrEffect = {
  wasPr: boolean
  isPr: boolean
  othersAdded: number
  othersRemoved: number
  bestBefore: BestSet | null
  bestAfter: BestSet | null
}

export type CorrectLoggedSetResult = { ok: true; prs: PrEffect } | WriteFailure

type BestSetRow = { weight_lb: number; reps: number; estimated_1rm: number } | null

const toBestSet = (row: BestSetRow) =>
  row && { weightLb: row.weight_lb, reps: row.reps, estimated1rm: row.estimated_1rm }

// Changes one logged set's weight and reps. The change runs in a database
// function (supabase/0011_correct_logged_set.sql) so the exercise's PRs are
// rebuilt in the same transaction. It only goes through if the set still has
// the `before` numbers.
export async function correctLoggedSet(
  setId: string,
  before: SetNumbers,
  after: SetNumbers,
): Promise<CorrectLoggedSetResult> {
  const writer = await requireWriter()
  if (!writer.ok) return writer

  if (!UUID.test(String(setId))) return { ok: false, error: "Unknown set." }
  if (!Number.isFinite(after?.weightLb) || after.weightLb < 0 || after.weightLb > 9999.99) {
    return { ok: false, error: "Weight must be between 0 and 9999.99 lb." }
  }
  if (!Number.isInteger(after.reps) || after.reps < 1 || after.reps > 200) {
    return { ok: false, error: "Reps must be between 1 and 200." }
  }

  // The function scopes the change to p_user_id, so that's the ownership check.
  const { data, error } = await supabaseAdmin.rpc("correct_logged_set", {
    p_set_id: setId,
    p_user_id: writer.userId,
    p_old_weight_lb: before?.weightLb,
    p_old_reps: before?.reps,
    p_new_weight_lb: after.weightLb,
    p_new_reps: after.reps,
  })

  if (error) {
    if (error.code === UNKNOWN_FUNCTION) {
      return {
        ok: false,
        error: "Correcting sets needs migration 0011 run on the database. Nothing was changed.",
      }
    }
    return databaseError(error)
  }
  if (data.status === "missing") return { ok: false, error: "That set no longer exists." }
  if (data.status === "changed") {
    return {
      ok: false,
      error: "That set was changed after this preview was made. Nothing was changed. Ask for a new one.",
    }
  }

  // Home, progress and history all read this data.
  revalidatePath("/", "layout")

  return {
    ok: true,
    prs: {
      wasPr: data.was_pr,
      isPr: data.is_pr,
      othersAdded: data.others_added,
      othersRemoved: data.others_removed,
      bestBefore: toBestSet(data.best_before),
      bestAfter: toBestSet(data.best_after),
    },
  }
}
