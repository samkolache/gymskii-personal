"use client"

import Link from "next/link"
import { useSelectedLayoutSegment } from "next/navigation"
import { ChevronRight } from "lucide-react"
import {
  elapsedSeconds,
  formatClock,
  useActiveWorkout,
  useNow,
} from "@/app/components/mobile/activeWorkout"
import { cn } from "@/lib/utils"

// The way back into a workout that's still running, floating above the
// BottomNav on every phone screen. Renders nothing when none is.
export function ActiveWorkoutBar({ hideOnHome }: { hideOnHome?: boolean }) {
  const segment = useSelectedLayoutSegment()
  const active = useActiveWorkout()
  const now = useNow()

  // The tracker and picker cover it anyway; the sign-in page has no workout.
  if (!active || segment === "login" || segment === "workout") return null
  if (hideOnHome && segment === null) return null

  const paused = active.pausedAt !== null

  return (
    <div className="md:hidden">
      {/* Keeps the end of the page clear of the bar. */}
      <div aria-hidden="true" className="h-20" />
      {/* Sits clear of the "+", which overlaps the nav's top edge. Under the
          nav's scrim (z-40), so the action menu dims it too. */}
      <Link
        href={`/workout/${active.key}`}
        className="fixed inset-x-4 bottom-[calc(3.5rem+env(safe-area-inset-bottom)+2rem)] z-30 flex items-center gap-3 rounded-2xl border border-primary-border bg-bg-2 px-4 py-3 shadow-elev-2 outline-none focus-visible:border-ring"
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-2.5 flex-none rounded-full",
            paused ? "bg-border" : "bg-success ring-4 ring-success/20",
          )}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-dash-caption uppercase tracking-wider text-text-tertiary">
            {paused ? "Workout paused" : "Workout in progress"}
          </span>
          <span className="truncate font-medium">{active.title}</span>
        </span>
        <span role="timer" aria-label="Elapsed time" className="font-mono font-semibold tabular-nums">
          {formatClock(elapsedSeconds(active, now))}
        </span>
        <span className="flex flex-none items-center gap-1 text-caption font-semibold text-primary-text">
          Resume
          <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      </Link>
    </div>
  )
}
