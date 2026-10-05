"use client"

import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/muscle-groups"
import { cn } from "@/lib/utils"

type MuscleFilterProps = {
  // Only the groups in these rows get a chip.
  rows: { muscleGroup: MuscleGroup }[]
  // null is "All".
  value: MuscleGroup | null
  onChange: (value: MuscleGroup | null) => void
  className?: string
}

// A row of chips that narrows a list to one muscle group.
export function MuscleFilter({ rows, value, onChange, className }: MuscleFilterProps) {
  const present = new Set(rows.map((r) => r.muscleGroup))
  const groups = MUSCLE_GROUPS.filter((g) => present.has(g))

  return (
    <div
      role="group"
      aria-label="Filter by muscle group"
      className={cn("scrollbar-none flex flex-none gap-2 overflow-x-auto", className)}
    >
      <Chip label="All" active={value === null} onClick={() => onChange(null)} />
      {groups.map((g) => (
        <Chip key={g} label={g} active={value === g} onClick={() => onChange(g)} />
      ))}
    </div>
  )
}

type ChipProps = {
  label: string
  active: boolean
  onClick: () => void
}

function Chip({ label, active, onClick }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-9 flex-none rounded-full border px-4 text-caption font-medium whitespace-nowrap transition-colors outline-none focus-visible:border-ring",
        active
          ? "border-transparent bg-bg-2 text-foreground"
          : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  )
}
