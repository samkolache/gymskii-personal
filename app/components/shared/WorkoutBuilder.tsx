"use client"

import { useState, useTransition } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createWorkout } from "@/app/exercises/actions"
import { inputClass, labelClass, selectClass } from "@/app/components/shared/fieldStyles"
import type { ExerciseRow } from "@/app/components/mobile/ExerciseListCard"
import { cn } from "@/lib/utils"

type WorkoutBuilderProps = {
  exercises: ExerciseRow[]
  onCancel: () => void
  onCreated: (workoutId: string) => void
  cancelLabel?: string
  // The host decides the padding, and how the footer sits — screen chrome or
  // a modal's edge.
  bodyClassName?: string
  footerClassName?: string
}

// Name a new workout and pick its exercises, in order. Renders a scrolling
// body and a footer, so it expects a flex column with a bounded height.
export function WorkoutBuilder({
  exercises,
  onCancel,
  onCreated,
  cancelLabel = "Cancel",
  bodyClassName,
  footerClassName,
}: WorkoutBuilderProps) {
  const [title, setTitle] = useState("")
  const [pickedId, setPickedId] = useState("")
  const [exerciseIds, setExerciseIds] = useState<string[]>([])
  const [saving, startSaving] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const byId = new Map(exercises.map((ex) => [ex.id, ex]))
  const picked = exerciseIds.flatMap((id) => byId.get(id) ?? [])
  // The same exercise twice in one workout makes no sense, and the schema
  // rejects it anyway.
  const addable = exercises.filter((ex) => !exerciseIds.includes(ex.id))

  const canSave = picked.length > 0 && !!title.trim() && !saving

  function add() {
    if (!pickedId) return
    setExerciseIds((list) => (list.includes(pickedId) ? list : [...list, pickedId]))
    setPickedId("")
  }

  function save() {
    if (!canSave) return
    setError(null)
    startSaving(async () => {
      try {
        const result = await createWorkout({ title, exerciseIds })
        if (!result.ok) {
          setError(result.error)
          return
        }
        onCreated(result.workoutId)
      } catch {
        setError("Could not save. Check your connection and try again.")
      }
    })
  }

  return (
    <>
      <div className={cn("scroll-lane flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto", bodyClassName)}>
        <label className="flex flex-col gap-2">
          <span className={labelClass}>Workout title</span>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Push Day A"
            maxLength={80}
            className={inputClass}
          />
        </label>

        <div className="flex flex-col gap-2">
          <span className={labelClass}>Add exercises</span>
          <div className="grid grid-cols-[1fr_4.5rem] gap-2">
            {/* Ids, not names — these rows are FKs into exercises. */}
            <select
              value={pickedId}
              onChange={(e) => setPickedId(e.target.value)}
              aria-label="Exercise to add"
              disabled={addable.length === 0}
              className={cn(selectClass, "disabled:opacity-50")}
            >
              <option value="">
                {addable.length === 0 ? "All exercises added" : "Pick an exercise"}
              </option>
              {addable.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
            <Button className="h-10 text-paragraph" disabled={!pickedId} onClick={add}>
              Add
            </Button>
          </div>
        </div>

        {picked.length > 0 ? (
          <ol className="flex flex-col gap-2">
            {picked.map((ex, i) => (
              <li
                key={ex.id}
                className="flex items-center justify-between gap-2.5 rounded-lg border border-border bg-card px-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="w-4 flex-none font-mono text-caption text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="truncate">{ex.name}</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${ex.name}`}
                  className="text-muted-foreground"
                  onClick={() => setExerciseIds((list) => list.filter((id) => id !== ex.id))}
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-xl border border-dashed border-border px-3.5 py-6 text-center text-caption text-muted-foreground">
            No exercises yet — pick one above and hit Add.
          </p>
        )}
      </div>

      <footer className={cn("flex flex-none flex-col gap-2.5", footerClassName)}>
        {error && <p className="text-caption text-danger">{error}</p>}
        <Button
          variant="outline"
          className="h-12 rounded-xl text-paragraph text-foreground"
          disabled={saving}
          onClick={onCancel}
        >
          {cancelLabel}
        </Button>
        <Button className="h-12 rounded-xl text-paragraph" disabled={!canSave} onClick={save}>
          {saving ? "Saving…" : picked.length ? `Save workout (${picked.length})` : "Save workout"}
        </Button>
      </footer>
    </>
  )
}
