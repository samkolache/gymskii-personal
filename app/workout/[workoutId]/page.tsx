import { notFound } from "next/navigation"
import { WorkoutTracker } from "@/app/components/mobile/WorkoutTracker"
import { getWorkoutPlan } from "@/lib/workouts"

// /workout/<workout id>, or /workout/empty for an empty workout.
export default async function TrackWorkoutPage({
  params,
}: {
  params: Promise<{ workoutId: string }>
}) {
  const { workoutId } = await params
  const plan = await getWorkoutPlan(workoutId)
  if (!plan) notFound()

  // Keyed so switching workouts starts a fresh timer and inputs.
  return <WorkoutTracker key={workoutId} plan={plan} />
}
