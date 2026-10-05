"use client"

import { Badge } from "@/components/ui/badge"
import { WorkoutExerciseRow } from "@/app/components/mobile/WorkoutExerciseRow"
import { cn } from "@/lib/utils"
import type { SessionCardProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

// One logged workout. Each exercise expands to its sets.
export function SessionCard({
  title,
  day,
  duration,
  notes,
  setCount,
  prCount,
  exercises,
}: SessionCardProps) {
  return (
    <section className={cn(CARD, "flex flex-col overflow-hidden")}>
      <header className="flex items-start justify-between gap-3 border-b border-divider p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <p className={cn(EYEBROW, "text-text-tertiary")}>
            {day} · {duration} · {setCount} {setCount === 1 ? "set" : "sets"}
          </p>
          <h4 className="truncate">{title}</h4>
        </div>
        {prCount > 0 && (
          <Badge variant="pr" className="w-auto">
            {prCount} {prCount === 1 ? "PR" : "PRs"}
          </Badge>
        )}
      </header>

      <div className="text-caption">
        {exercises.map((exercise) => (
          <WorkoutExerciseRow key={exercise.id} exercise={exercise} />
        ))}
      </div>

      {notes && (
        <p className="border-t border-divider px-4 py-3 text-caption text-muted-foreground">
          {notes}
        </p>
      )}
    </section>
  )
}
