"use client"

import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"
import type { NutritionDayProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

// One color per row, the same ones the dashboard's nutrition card uses.
const COLORS: Record<NutritionDayProps["rows"][number]["label"], string> = {
  Calories: "var(--primary)",
  Protein: "var(--macro-protein)",
  Carbs: "var(--macro-carbs)",
  Fat: "var(--macro-fat)",
}

// One day's food against the daily goals.
export function NutritionDay({ label, isToday, rows }: NutritionDayProps) {
  return (
    <section className={cn(CARD, "flex flex-col gap-4 p-4")}>
      <header className="flex flex-col gap-1">
        <p className={cn(EYEBROW, "text-text-tertiary")}>
          Nutrition{isToday && " · still in progress"}
        </p>
        <h4>{label}</h4>
      </header>

      <div className="flex flex-col gap-3.5">
        {rows.map((row) => {
          const over = row.goal != null && row.eaten > row.goal
          return (
            <Progress
              key={row.label}
              value={row.goal ? Math.min(row.eaten / row.goal, 1) * 100 : 0}
              aria-label={row.label}
              style={{ "--progress-color": COLORS[row.label] } as React.CSSProperties}
              className="flex-col gap-2 **:data-[slot=progress-track]:h-1.5"
            >
              <span className="order-first flex items-baseline justify-between gap-3 text-caption">
                <span className="flex items-center gap-2">
                  <span aria-hidden className="size-2 rounded-xs bg-(--progress-color)" />
                  {row.label}
                </span>
                <span className="text-dash-caption text-muted-foreground">
                  <span
                    className={cn(
                      "font-mono text-caption font-semibold tabular-nums",
                      over ? "text-warning" : "text-foreground",
                    )}
                  >
                    {row.eaten.toLocaleString("en-US")}
                  </span>
                  {row.goal != null && ` / ${row.goal.toLocaleString("en-US")}`} {row.unit}
                </span>
              </span>
            </Progress>
          )
        })}
      </div>
    </section>
  )
}
