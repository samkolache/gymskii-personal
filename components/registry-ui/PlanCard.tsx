import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { PlanCardProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

// A workout the coach is proposing. The only card whose content the coach
// writes itself.
export function PlanCard({ title, exercises }: PlanCardProps) {
  return (
    <section className={cn(CARD, "flex flex-col overflow-hidden")}>
      <header className="flex flex-col gap-1 border-b border-divider p-4">
        <p className={cn(EYEBROW, "text-ai-purple")}>Coach&apos;s plan</p>
        <h4 className="truncate">{title}</h4>
      </header>

      <ol className="px-4 py-1.5">
        {exercises.map((exercise, i) => (
          <li
            key={`${exercise.name}-${i}`}
            className="grid grid-cols-[1.25rem_1fr_auto] items-baseline gap-3 py-2 text-caption"
          >
            <span className="font-mono text-text-tertiary tabular-nums">{i + 1}</span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex items-center gap-2">
                <span className="truncate">{exercise.name}</span>
                {!exercise.inLibrary && <Badge variant="secondary">New</Badge>}
              </span>
              {exercise.note && (
                <span className="text-dash-caption text-text-tertiary">{exercise.note}</span>
              )}
            </span>
            <span className="flex flex-col items-end font-mono whitespace-nowrap tabular-nums">
              <span className="font-semibold">
                {exercise.sets} × {exercise.reps}
              </span>
              {exercise.weight && (
                <span className="text-dash-caption text-muted-foreground">{exercise.weight}</span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
