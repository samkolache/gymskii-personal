import { dataUserId } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"
import { MUSCLE_GROUPS } from "@/lib/muscle-groups"

// GET /api/exercises[?muscleGroup=Chest] — every exercise with its current PR.
//
// Reads the exercise_stats view, which already resolves "best lift ever" per
// exercise, so this is one query for all 23 rather than one per card.
// Route Handlers aren't cached by default, so this always reflects the DB.
export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get("muscleGroup")
  const muscleGroup = MUSCLE_GROUPS.find((g) => g === requested)

  let query = supabaseAdmin
    .from("exercise_stats")
    .select(
      "exercise_id, name, muscle_group, equipment, counts_bodyweight, is_favorite, pr_weight_lb, pr_reps, pr_estimated_1rm, pr_achieved_at",
    )
    .eq("user_id", await dataUserId())

  if (muscleGroup) {
    query = query.eq("muscle_group", muscleGroup)
  }

  // Group the rows by muscle even when no filter is applied.
  const { data, error } = await query.order("muscle_group").order("name")

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  const exercises = data.map((row) => ({
    id: row.exercise_id,
    name: row.name,
    muscleGroup: row.muscle_group,
    equipment: row.equipment,
    countsBodyweight: row.counts_bodyweight,
    isFavorite: row.is_favorite,
    // null for the exercises with no lifts logged yet
    pr: row.pr_reps === null
      ? null
      : {
          weightLb: Number(row.pr_weight_lb),
          reps: row.pr_reps,
          estimated1rm: Number(row.pr_estimated_1rm),
          achievedAt: row.pr_achieved_at,
        },
  }))

  return Response.json({ exercises })
}
