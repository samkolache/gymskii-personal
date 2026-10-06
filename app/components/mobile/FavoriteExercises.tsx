import { ArrowRight, Plus } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { BestSetReadout } from "@/app/components/shared/BestSetReadout"
import { LibraryButton } from "@/app/components/shared/LibraryDialog"
import { cardCtaClass } from "@/app/components/shared/RecentWorkout"
import type { ExerciseRow } from "@/app/components/mobile/ExerciseListCard"
import type { LibraryWorkout } from "@/lib/workouts"

type FavoriteExercisesProps = {
  // The whole catalog: the card lists the starred ones, the library gets all.
  exercises: ExerciseRow[]
  workouts: LibraryWorkout[]
}

// Starred exercises with their current PR. Stars are set in the library, which
// "View all exercises" opens.
export function FavoriteExercises({ exercises, workouts }: FavoriteExercisesProps) {
  const favorites = exercises.filter((ex) => ex.isFavorite)

  return (
    <section>
      <Card className="border border-border-subtle bg-bg-1 sheen-glass shadow-elev-1 inset-shadow-[0_1px_0_var(--border-highlight)] ring-0 [--card-spacing:--spacing(4)]">
        <CardHeader>
          <CardDescription className="font-mono text-dash-eyebrow font-medium uppercase text-text-tertiary">
            Favorite exercises
          </CardDescription>
        </CardHeader>
        <CardContent>
          {favorites.length === 0 ? (
            <CardDescription className="text-dash-body">
              {exercises.length === 0
                ? "No exercises yet."
                : "Star an exercise in the library to keep its PR here."}
            </CardDescription>
          ) : (
            <ul className="flex flex-col">
              {favorites.map((ex) => (
                <li
                  key={ex.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-divider py-3 last:pb-0"
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-dash-body font-medium text-foreground">
                      {ex.name}
                    </span>
                    <span className="truncate text-dash-small text-muted-foreground">
                      {ex.muscleGroup}
                      {ex.best && ` · ${ex.best.date}`}
                    </span>
                  </div>
                  <BestSetReadout best={ex.best} className="text-dash-body" />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
        <CardContent>
          {exercises.length === 0 ? (
            <LibraryButton
              className={cardCtaClass}
              exercises={exercises}
              workouts={workouts}
              startOn="exercise"
            >
              <Plus aria-hidden="true" />
              <span className="text-dash-body font-semibold">Add your first exercise</span>
            </LibraryButton>
          ) : (
            <LibraryButton className={cardCtaClass} exercises={exercises} workouts={workouts}>
              <span className="text-dash-body font-semibold">View all exercises</span>
              <ArrowRight aria-hidden="true" />
            </LibraryButton>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
