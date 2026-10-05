import { connection } from "next/server"
import { dataUserId } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"
import type { Exercise } from "@/app/components/mobile/ExerciseListCard"

// Server-only: reads through the service-role client.

// Every exercise with its current PR, ordered the way the list renders them.
export async function getAllExercises(): Promise<Exercise[]> {
  await connection()

  const { data, error } = await supabaseAdmin
    .from("exercise_stats")
    .select(
      "exercise_id, name, muscle_group, equipment, counts_bodyweight, is_favorite, pr_weight_lb, pr_reps, pr_estimated_1rm, pr_achieved_at, latest_performed_at",
    )
    .eq("user_id", await dataUserId())
    .order("muscle_group")
    .order("name")

  if (error) throw new Error(error.message)

  return data.map((row) => ({
    id: row.exercise_id,
    name: row.name,
    muscleGroup: row.muscle_group,
    equipment: row.equipment,
    countsBodyweight: row.counts_bodyweight,
    isFavorite: row.is_favorite,
    lastPerformedAt: row.latest_performed_at,
    pr: row.pr_reps === null
      ? null
      : {
          weightLb: Number(row.pr_weight_lb),
          reps: row.pr_reps,
          estimated1rm: Number(row.pr_estimated_1rm),
          achievedAt: row.pr_achieved_at,
        },
  }))
}
