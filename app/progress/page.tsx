import { FavoriteExercises } from "@/app/components/mobile/FavoriteExercises"
import { toExerciseRow } from "@/app/components/mobile/ExerciseListCard"
import { RecentWorkout } from "@/app/components/shared/RecentWorkout"
import { getAllExercises } from "@/lib/exercises"
import { getViewer } from "@/lib/auth"
import { getRecentSessions, toSessionView } from "@/lib/workout-history"
import { getWorkoutLibrary } from "@/lib/workouts"

// The phone's Progress tab: the last workout and the starred exercises' PRs.
// Each card opens the same modal the web dashboard's navbar does — the session
// history from the first, the exercise library from the second.
export default async function ProgressPage() {
  const [viewer, allExercises, allSessions, workouts] = await Promise.all([
    getViewer(),
    getAllExercises(),
    getRecentSessions(),
    getWorkoutLibrary(),
  ])

  // Shaped for the modals, which are client components.
  const exercises = allExercises.map(toExerciseRow)
  const sessions = allSessions.map(toSessionView)

  return (
    <div className="flex flex-col gap-4 px-4 py-5">
      <div>
        <h1>Progress</h1>
        <span className="text-caption text-muted-foreground">Sessions and personal records</span>
      </div>

      <RecentWorkout
        sessions={sessions}
        exercises={exercises}
        workouts={workouts}
        readOnly={viewer?.kind === "demo"}
      />
      <FavoriteExercises exercises={exercises} workouts={workouts} />
    </div>
  )
}
