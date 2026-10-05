"use client"

import { useEffect, useState } from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { WorkoutPickerList } from "@/app/components/mobile/WorkoutPickerList"
import type { WorkoutTemplate } from "@/lib/workouts"

type WorkoutPickerDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function WorkoutPickerDialog({ open, onOpenChange }: WorkoutPickerDialogProps) {
  const [workouts, setWorkouts] = useState<WorkoutTemplate[] | null>(null)
  const [failed, setFailed] = useState(false)

  // Refetch on every open so "last done" stays current. The previous list
  // stays up in the meantime.
  useEffect(() => {
    if (!open) return
    let cancelled = false

    fetch("/api/workouts")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((data: { workouts: WorkoutTemplate[] }) => {
        if (cancelled) return
        setWorkouts(data.workouts)
        setFailed(false)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })

    return () => {
      cancelled = true
    }
  }, [open])

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-[70] bg-background/75 duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        {/* A sheet rising from the bottom, as tall as its list needs. */}
        <DialogPrimitive.Popup className="fixed inset-x-0 bottom-0 z-[70] mx-auto flex max-h-[calc(100dvh-2rem)] max-w-md flex-col gap-5 overflow-y-auto rounded-t-3xl border border-border bg-bg-1 px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-elev-1 outline-none duration-200 data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-8 data-closed:animate-out data-closed:fade-out-0 data-closed:slide-out-to-bottom-8">
          <span aria-hidden="true" className="mx-auto h-1 w-10 flex-none rounded-full bg-border" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <DialogPrimitive.Description className="text-caption uppercase tracking-wider text-text-tertiary">
                Your saved splits
              </DialogPrimitive.Description>
              <DialogPrimitive.Title className="text-h1">Start a workout</DialogPrimitive.Title>
            </div>
            <DialogPrimitive.Close
              render={
                <Button
                  variant="ghost"
                  size="icon-lg"
                  className="flex-none rounded-full bg-bg-2"
                  aria-label="Close"
                />
              }
            >
              <X aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          {workouts ? (
            <WorkoutPickerList workouts={workouts} onSelect={() => onOpenChange(false)} />
          ) : failed ? (
            <p className="text-caption text-danger">Could not load workouts.</p>
          ) : (
            <p className="text-caption text-muted-foreground">Loading…</p>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
