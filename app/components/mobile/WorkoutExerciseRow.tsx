"use client"

import { useId, useState } from "react"
import { ChevronRight } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import type { WorkoutExercise } from "@/lib/workout-history"
import { cn } from "@/lib/utils"

// One exercise in the workout detail list. Tapping it expands the set table.
export function WorkoutExerciseRow({ exercise }: { exercise: WorkoutExercise }) {
  const [open, setOpen] = useState(false)
  const setsId = useId()

  return (
    <div
      className={cn(
        "border-t border-divider first:border-t-0",
        exercise.isPr && "bg-grad-spotlight shadow-[inset_2px_0_0_var(--primary)]",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={setsId}
        onClick={() => setOpen((v) => !v)}
        className="grid w-full grid-cols-[1fr_auto] items-center gap-3 px-3.5 py-3 text-left"
      >
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="min-w-0 truncate font-medium">{exercise.name}</span>
            {exercise.isPr && <Badge variant="pr" className="w-auto">PR</Badge>}
          </div>
          <span className="text-caption text-muted-foreground">
            {exercise.muscleGroup} · {exercise.sets.length}{" "}
            {exercise.sets.length === 1 ? "set" : "sets"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "font-mono font-semibold whitespace-nowrap",
              exercise.isPr && "text-primary-text",
            )}
          >
            {exercise.top}
          </span>
          <ChevronRight
            aria-hidden="true"
            className={cn(
              "size-4 text-muted-foreground transition-transform duration-200",
              open && "rotate-90",
            )}
          />
        </div>
      </button>

      {/* 0fr -> 1fr animates to the content's natural height. */}
      <div
        id={setsId}
        className={cn(
          "grid transition-all duration-200 ease-out",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <div className="px-3.5 pb-3">
            <div className="grid grid-cols-[2rem_1fr_1fr] gap-2 border-t border-divider py-2 text-caption uppercase tracking-wider text-muted-foreground">
              <span>Set</span>
              <span>Weight</span>
              <span className="text-right">Reps</span>
            </div>
            {exercise.sets.map((set) => (
              <div
                key={set.id}
                className="grid grid-cols-[2rem_1fr_1fr] gap-2 border-t border-divider py-2 font-mono text-caption"
              >
                <span className="text-muted-foreground">{set.n}</span>
                <span className={cn(set.isPr && "font-semibold text-primary")}>
                  {set.weight}
                </span>
                <span className="text-right text-muted-foreground">{set.reps}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
