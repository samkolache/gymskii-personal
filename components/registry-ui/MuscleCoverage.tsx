import { cn } from "@/lib/utils"
import type { MuscleCoverageProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

// Longer than this without training a group and it's called out.
const STALE_DAYS = 14

// Sets per muscle group, and how long since each was trained.
export function MuscleCoverage({ days, groups }: MuscleCoverageProps) {
  const most = Math.max(...groups.map((g) => g.sets), 1)

  return (
    <section className={cn(CARD, "flex flex-col gap-3 p-4")}>
      <header className="flex flex-col gap-1">
        <p className={cn(EYEBROW, "text-text-tertiary")}>Sets · last {days} days</p>
        <h4>Muscle group coverage</h4>
      </header>

      <ul className="flex flex-col gap-2.5">
        {groups.map((group) => {
          const stale = group.daysSince == null || group.daysSince > STALE_DAYS
          return (
            <li key={group.muscleGroup} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-caption">
                <span>{group.muscleGroup}</span>
                <span className={cn("text-dash-caption", stale ? "text-warning" : "text-text-tertiary")}>
                  <span className="font-mono tabular-nums">{group.sets}</span>{" "}
                  {group.sets === 1 ? "set" : "sets"} ·{" "}
                  {group.daysSince == null ? (
                    "never trained"
                  ) : group.daysSince === 0 ? (
                    "today"
                  ) : (
                    <>
                      <span className="font-mono tabular-nums">{group.daysSince}</span>d ago
                    </>
                  )}
                </span>
              </div>
              <div className="h-1.5 rounded-full track-glass" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(group.sets / most) * 100}%` }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
