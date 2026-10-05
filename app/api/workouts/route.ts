import { getWorkoutTemplates } from "@/lib/workouts"

// GET /api/workouts — saved workout templates for the start-workout picker.
export async function GET() {
  try {
    return Response.json({ workouts: await getWorkoutTemplates() })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load workouts"
    return Response.json({ error: message }, { status: 500 })
  }
}
