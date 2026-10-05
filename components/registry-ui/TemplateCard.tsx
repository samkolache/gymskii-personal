import { cn } from "@/lib/utils"
import type { TemplateCardProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

// A saved workout: its exercises in order.
export function TemplateCard({ name, exercises }: TemplateCardProps) {
  return (
    <section className={cn(CARD, "flex flex-col overflow-hidden")}>
      <header className="flex flex-col gap-1 border-b border-divider p-4">
        <p className={cn(EYEBROW, "text-text-tertiary")}>
          Saved workout · {exercises.length} {exercises.length === 1 ? "exercise" : "exercises"}
        </p>
        <h4 className="truncate">{name}</h4>
      </header>

      <ol className="px-4 py-1.5">
        {exercises.map((exercise, i) => (
          <li
            key={exercise.name}
            className="grid grid-cols-[1.25rem_1fr_auto] items-baseline gap-3 py-1.5 text-caption"
          >
            <span className="font-mono text-text-tertiary tabular-nums">{i + 1}</span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{exercise.name}</span>
              <span className="text-dash-caption text-text-tertiary">
                {exercise.muscleGroup}
                {!exercise.logged && " · never logged"}
              </span>
            </span>
            {exercise.target && (
              <span className="font-mono whitespace-nowrap text-muted-foreground tabular-nums">
                {exercise.target}
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
