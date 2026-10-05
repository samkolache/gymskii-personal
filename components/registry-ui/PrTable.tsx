import { BestSetReadout } from "@/app/components/shared/BestSetReadout"
import { cn } from "@/lib/utils"
import type { PrTableProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

// Current PRs, grouped by muscle group.
export function PrTable({ muscleGroup, groups }: PrTableProps) {
  return (
    <section className={cn(CARD, "flex flex-col overflow-hidden")}>
      <header className="flex flex-col gap-1 border-b border-divider p-4">
        <p className={cn(EYEBROW, "text-text-tertiary")}>Best set · est. 1RM</p>
        <h4>{muscleGroup ? `${muscleGroup} PRs` : "Current PRs"}</h4>
      </header>

      {groups.map((group) => (
        <div key={group.muscleGroup} className="border-t border-divider first:border-t-0">
          {/* The heading already names the group when there's only one. */}
          {!muscleGroup && (
            <p className={cn(EYEBROW, "px-4 pt-3 text-text-tertiary")}>{group.muscleGroup}</p>
          )}
          <ul className="px-4 py-1.5">
            {group.rows.map((row) => (
              <li
                key={row.name}
                className="grid grid-cols-[1fr_auto_3.5rem] items-baseline gap-3 py-1.5 text-caption"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{row.name}</span>
                  <span className="text-dash-caption text-text-tertiary">{row.date}</span>
                </span>
                <BestSetReadout best={row} />
                <span className="text-right font-mono text-muted-foreground tabular-nums">
                  {row.oneRm}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
