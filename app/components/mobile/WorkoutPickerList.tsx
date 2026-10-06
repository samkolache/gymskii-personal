"use client"

import Link from "next/link"
import { Play } from "lucide-react"
import { useActiveWorkout } from "@/app/components/mobile/activeWorkout"
import type { WorkoutTemplate } from "@/lib/workouts"
import { cn } from "@/lib/utils"

type WorkoutPickerListProps = {
  workouts: WorkoutTemplate[]
  // Lets the sheet close itself as navigation starts.
  onSelect?: () => void
}

// The saved workouts. Shared by the sheet and the /workout page.
// A workout already in progress is marked, and its button resumes it.
export function WorkoutPickerList({ workouts, onSelect }: WorkoutPickerListProps) {
  const activeKey = useActiveWorkout()?.key

  if (workouts.length === 0) {
    return (
      <p className="text-caption text-muted-foreground">
        No workouts yet — create one in the library first.
      </p>
    )
  }

  return (
    <ul className="flex flex-col gap-3">
      {workouts.map((w) => {
        const isActive = w.id === activeKey

        return (
          <li key={w.id}>
            <Link
              href={`/workout/${w.id}`}
              onClick={onSelect}
              className={cn(
                "flex items-center gap-3 rounded-2xl border bg-card p-4 transition-colors outline-none hover:bg-bg-2 focus-visible:border-ring",
                isActive || w.isUpNext ? "border-primary-border" : "border-border",
                isActive && "bg-primary-subtle",
              )}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 items-baseline gap-2">
                  <span className="truncate text-card-title font-semibold">{w.title}</span>
                  {(isActive || w.isUpNext) && (
                    <span className="flex-none text-dash-caption font-medium uppercase tracking-wider text-primary-text">
                      {isActive ? "Active" : "Up next"}
                    </span>
                  )}
                </div>
                <span className="truncate text-caption text-muted-foreground">{w.meta}</span>
              </div>
              {/* Only the up-next split gets the filled button, so one CTA leads. */}
              <span
                className={cn(
                  "flex h-11 flex-none items-center gap-2 rounded-full px-4 text-paragraph font-semibold",
                  w.isUpNext
                    ? "bg-grad-primary text-primary-foreground shadow-[0_0_20px_color-mix(in_oklab,var(--primary)_40%,transparent)]"
                    : "border border-primary-border bg-primary-subtle text-primary-text",
                )}
              >
                <Play className="size-4" aria-hidden="true" />
                {isActive ? "Resume" : "Start"}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
