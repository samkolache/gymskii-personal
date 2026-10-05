import { ArrowDown, ArrowUp, Minus } from "lucide-react"
import { cn } from "@/lib/utils"
import type { CompareRow, SessionCompareProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

function Direction({ direction }: { direction: CompareRow["direction"] }) {
  if (direction === "up") return <ArrowUp aria-label="Up" className="size-4 text-success" />
  if (direction === "down") return <ArrowDown aria-label="Down" className="size-4 text-danger" />
  if (direction === "same") return <Minus aria-label="Same" className="size-4 text-text-tertiary" />
  return <span className="size-4" />
}

// The two most recent sessions of one workout, top set against top set.
export function SessionCompare({ title, currentDay, previousDay, rows }: SessionCompareProps) {
  return (
    <section className={cn(CARD, "flex flex-col overflow-hidden")}>
      <header className="flex flex-col gap-1 border-b border-divider p-4">
        <p className={cn(EYEBROW, "text-text-tertiary")}>Top set · {previousDay} → {currentDay}</p>
        <h4 className="truncate">{title}</h4>
      </header>

      <ul className="px-4 py-1.5">
        {rows.map((row) => (
          <li
            key={row.name}
            className="grid grid-cols-[1fr_auto_1rem_auto] items-center gap-3 py-1.5 text-caption"
          >
            <span className="truncate">{row.name}</span>
            <span className="font-mono whitespace-nowrap text-muted-foreground tabular-nums">
              {row.previous ?? "—"}
            </span>
            <Direction direction={row.direction} />
            <span className="min-w-16 text-right font-mono font-semibold whitespace-nowrap tabular-nums">
              {row.current ?? "—"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
