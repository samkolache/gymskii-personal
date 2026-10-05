import type { BestSet } from "@/app/components/mobile/ExerciseListCard"
import { cn } from "@/lib/utils"

type BestSetReadoutProps = {
  best: Pick<BestSet, "load" | "reps"> | null
  className?: string
}

const quietClass = "text-caption font-normal text-muted-foreground"

// A PR as "135 lb × 8": the numbers carry the weight, the unit and × sit back.
export function BestSetReadout({ best, className }: BestSetReadoutProps) {
  if (!best) return <span className={cn("font-mono text-muted-foreground", className)}>—</span>

  return (
    <span className={cn("font-mono font-semibold whitespace-nowrap text-primary-text", className)}>
      {best.load}
      {best.load !== "BW" && <span className={quietClass}> lb</span>}
      <span className={quietClass}> × </span>
      {best.reps}
    </span>
  )
}
