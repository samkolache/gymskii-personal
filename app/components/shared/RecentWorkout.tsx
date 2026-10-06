import Link from "next/link"
import { ArrowRight, Play, Plus } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { LibraryButton } from "@/app/components/shared/LibraryDialog"
import { ProgressButton } from "@/app/components/shared/ProgressDialog"
import { cn } from "@/lib/utils"
import type { LibraryWorkout } from "@/lib/workouts"
import type { ExerciseRow } from "@/app/components/mobile/ExerciseListCard"
import type { SessionView } from "@/lib/workout-history"

// The full-width glowing button that closes a card. Shared with the favorites
// card on the Progress page.
export const cardCtaClass =
  "h-12 w-full rounded-xl bg-grad-primary shadow-[0_0_20px_color-mix(in_oklab,var(--primary)_40%,transparent)] hover:bg-grad-primary-hover hover:shadow-[0_0_28px_color-mix(in_oklab,var(--primary)_55%,transparent)]"

// Rows visible before the list scrolls — keep in step with the list's max height.
const VISIBLE_EXERCISES = 3

type RecentWorkoutProps = {
  // Newest first. The card shows the first; "View full session" opens the rest.
  sessions: SessionView[]
  exercises: ExerciseRow[]
  // Only on the phone's Progress page: with no session yet, the button leads
  // to the first one instead — building a workout, then starting it.
  workouts?: LibraryWorkout[]
  // The demo: the progress modal shows history but can't delete from it.
  readOnly?: boolean
}

export function RecentWorkout({ sessions, exercises, workouts, readOnly }: RecentWorkoutProps) {
  const [session] = sessions

  // PRs take the first slots; the rest fill in the order they were performed.
  const ranked = session
    ? [...session.exercises.filter((e) => e.isPr), ...session.exercises.filter((e) => !e.isPr)]
    : []
  const hidden = Math.max(ranked.length - VISIBLE_EXERCISES, 0)

  return (
    <section className="flex min-h-0 flex-col">
      <Card className="min-h-0 border border-border-subtle bg-bg-1 sheen-glass shadow-elev-1 inset-shadow-[0_1px_0_var(--border-highlight)] ring-0 [--card-spacing:--spacing(4)]">
        <CardHeader>
          <CardDescription className="font-mono text-dash-eyebrow font-medium uppercase text-text-tertiary">
            Recent workout
          </CardDescription>
          {session && (
            <CardTitle className="flex flex-col gap-1">
              <span className="text-dash-h3 font-semibold text-foreground">{session.title}</span>
              <span className="text-dash-small font-normal text-muted-foreground">
                {session.day}
                {session.durationMinutes && ` · ${session.duration}`}
                {` · ${session.exercises.length} ${session.exercises.length === 1 ? "exercise" : "exercises"}`}
              </span>
            </CardTitle>
          )}
          {session && session.prCount > 0 && (
            <CardAction>
              <span className="rounded-full border border-primary-border bg-primary-subtle px-2.5 py-0.5 font-mono text-dash-tag font-medium text-primary-text">
                <span className="font-mono">{session.prCount}</span> {session.prCount === 1 ? "PR" : "PRs"}
              </span>
            </CardAction>
          )}
        </CardHeader>
        {!session ? (
          <CardContent>
            <CardDescription className="text-dash-body">No workouts logged yet</CardDescription>
          </CardContent>
        ) : ranked.length === 0 ? (
          <CardContent>
            <CardDescription className="text-dash-body">
              No sets logged for this workout
            </CardDescription>
          </CardContent>
        ) : (
          <CardContent className="flex min-h-0 flex-col gap-3">
            <ul className="scroll-lane flex max-h-55 min-h-0 flex-col overflow-y-auto">
              {ranked.map((exercise) => {
                // `top` is "<load> × <reps>"; the load is "BW" for an unloaded bodyweight set.
                const [load, reps] = exercise.top.split(" × ")

                return (
                  <li
                    key={exercise.id}
                    className="grid grid-cols-[1fr_auto] items-start gap-3 border-t border-divider py-3 last:pb-0"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex items-baseline gap-2">
                        <span className="min-w-0 truncate text-dash-body font-medium text-foreground">
                          {exercise.name}
                        </span>
                        {exercise.isPr && (
                          <span className="font-mono text-dash-tag font-medium text-primary-text">PR</span>
                        )}
                      </div>
                      <span className="text-dash-small text-muted-foreground">
                        {exercise.muscleGroup}
                      </span>
                    </div>
                    <span className="text-dash-small whitespace-nowrap text-muted-foreground">
                      <span className="font-mono text-dash-body font-semibold text-foreground">{load}</span>
                      {load !== "BW" && " lb"} ×{" "}
                      <span className="font-mono text-dash-body font-semibold text-foreground">{reps}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
            {hidden > 0 && (
              <span className="text-dash-small text-muted-foreground">
                +{hidden} more {hidden === 1 ? "exercise" : "exercises"}
              </span>
            )}
          </CardContent>
        )}
        <CardContent>
          {session || !workouts ? (
            <ProgressButton
              className={cardCtaClass}
              sessions={sessions}
              exercises={exercises}
              readOnly={readOnly}
            >
              <span className="text-dash-body font-semibold">View full session</span>
              <ArrowRight aria-hidden="true" />
            </ProgressButton>
          ) : workouts.length === 0 ? (
            // A workout is built from exercises, so with none it opens on adding one.
            <LibraryButton
              className={cardCtaClass}
              exercises={exercises}
              workouts={workouts}
              startOn={exercises.length === 0 ? "exercise" : "workout"}
            >
              <Plus aria-hidden="true" />
              <span className="text-dash-body font-semibold">Create your first workout</span>
            </LibraryButton>
          ) : (
            <Link href="/workout" className={cn(buttonVariants(), cardCtaClass)}>
              <Play aria-hidden="true" />
              <span className="text-dash-body font-semibold">Start your first workout</span>
            </Link>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
