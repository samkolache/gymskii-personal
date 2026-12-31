"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import type { DeleteResult } from "@/app/exercises/actions"
import { cn } from "@/lib/utils"

type ConfirmDeleteProps = {
  question: string
  // Set when it can't be deleted: shown in place of the question, with nothing
  // to confirm.
  blocked?: string
  action: () => Promise<DeleteResult>
  onCancel: () => void
  onDeleted?: () => void
  className?: string
}

// The second step of a delete: the question, and the button that goes through
// with it. Whatever opened it stays in charge of showing and hiding it.
export function ConfirmDelete({
  question,
  blocked,
  action,
  onCancel,
  onDeleted,
  className,
}: ConfirmDeleteProps) {
  const [error, setError] = useState<string | null>(null)
  const [pending, startDelete] = useTransition()

  function remove() {
    setError(null)
    startDelete(async () => {
      try {
        const result = await action()
        if (result.ok) onDeleted?.()
        else setError(result.error)
      } catch {
        setError("Could not delete. Check your connection and try again.")
      }
    })
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-caption text-muted-foreground">{blocked ?? question}</p>
        <div className="flex flex-none gap-2">
          <Button variant="outline" disabled={pending} onClick={onCancel}>
            {blocked ? "OK" : "Cancel"}
          </Button>
          {!blocked && (
            <Button variant="destructive" disabled={pending} onClick={remove}>
              {pending ? "Deleting…" : "Delete"}
            </Button>
          )}
        </div>
      </div>
      {error && <p role="alert" className="text-caption text-danger">{error}</p>}
    </div>
  )
}
