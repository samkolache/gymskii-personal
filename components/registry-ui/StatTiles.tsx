import { cn } from "@/lib/utils"
import type { StatTilesProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

// Headline numbers, one tile each.
export function StatTiles({ tiles }: StatTilesProps) {
  return (
    <ul className="grid grid-cols-2 gap-2.5">
      {tiles.map((tile) => (
        <li key={tile.label} className={cn(CARD, "flex flex-col gap-1 p-4")}>
          <span className={cn(EYEBROW, "text-text-tertiary")}>{tile.label}</span>
          <span className="font-mono text-h2 font-semibold tabular-nums">{tile.value}</span>
          <span className="text-dash-caption text-text-tertiary">{tile.caption}</span>
        </li>
      ))}
    </ul>
  )
}
