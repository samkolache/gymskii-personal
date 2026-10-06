"use client"

import { useState, useTransition } from "react"
import { Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  addExerciseToWorkout,
  deleteWorkout,
  removeExerciseFromWorkout,
  type EditWorkoutResult,
} from "@/app/exercises/actions"
import { ConfirmDelete } from "@/app/components/shared/ConfirmDelete"
import { selectClass } from "@/app/components/shared/fieldStyles"
import type { ExerciseRow } from "@/app/components/mobile/ExerciseListCard"
import type { LibraryWorkout } from "@/lib/workouts"
import { cn } from "@/lib/utils"

type WorkoutEditorProps = {
  workout: LibraryWorkout
  // The whole catalog: the workout's rows are looked up in it, and the rest
  // are what can still be added.
  exercises: ExerciseRow[]
  // Called once the workout is gone, to leave its view.
  onDeleted?: () => void
  className?: string
}

// A saved workout's exercises, with a remove button on each and a picker to
// add more. Each edit saves on its own; the list settles when the action's
// re-render lands. Deleting the workout itself asks twice.
export function WorkoutEditor({ workout, exercises, onDeleted, className }: WorkoutEditorProps) {
  const [pickedId, setPickedId] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startEdit] = useTransition()

  const byId = new Map(exercises.map((ex) => [ex.id, ex]))
  const inWorkout = workout.exerciseIds.flatMap((id) => byId.get(id) ?? [])
  const addable = exercises.filter((ex) => !workout.exerciseIds.includes(ex.id))

  function edit(action: () => Promise<EditWorkoutResult>) {
    setError(null)
    startEdit(async () => {
      try {
        const result = await action()
        if (!result.ok) setError(result.error)
      } catch {
        setError("Could not save. Check your connection and try again.")
      }
    })
  }

  function add() {
    if (!pickedId) return
    const exerciseId = pickedId
    setPickedId("")
    edit(() => addExerciseToWorkout(workout.id, exerciseId))
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {inWorkout.length > 0 ? (
        <ol className={cn("flex flex-col gap-2 transition-opacity", pending && "opacity-60")}>
          {inWorkout.map((ex, i) => (
            <li
              key={ex.id}
              className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5"
            >
              <span className="w-4 flex-none font-mono text-caption text-muted-foreground">
                {i + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{ex.name}</span>
                <span className="text-caption text-muted-foreground">
                  {ex.muscleGroup} · {ex.equipment}
                </span>
              </div>
              <span className="flex-none font-mono text-caption font-semibold text-primary-text">
                {ex.prLabel}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${ex.name} from ${workout.title}`}
                className="flex-none text-muted-foreground hover:text-danger"
                disabled={pending}
                onClick={() => edit(() => removeExerciseFromWorkout(workout.id, ex.id))}
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-xl border border-dashed border-border px-3.5 py-6 text-center text-caption text-muted-foreground">
          No exercises in this workout — add one below.
        </p>
      )}

      {error && <p className="text-caption text-danger">{error}</p>}

      <div className="grid grid-cols-[1fr_4.5rem] gap-2">
        <select
          value={pickedId}
          onChange={(e) => setPickedId(e.target.value)}
          aria-label={`Exercise to add to ${workout.title}`}
          disabled={addable.length === 0}
          className={cn(selectClass, "disabled:opacity-50")}
        >
          <option value="">
            {addable.length === 0 ? "All exercises added" : "Add an exercise"}
          </option>
          {addable.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name}
            </option>
          ))}
        </select>
        <Button className="h-10 text-paragraph" disabled={!pickedId || pending} onClick={add}>
          Add
        </Button>
      </div>

      <div className="mt-2 flex flex-col border-t border-divider pt-4">
        {deleting ? (
          <ConfirmDelete
            question={`Delete ${workout.title}? Sessions already logged from it are kept.`}
            action={() => deleteWorkout(workout.id)}
            onCancel={() => setDeleting(false)}
            onDeleted={onDeleted}
          />
        ) : (
          <Button variant="destructive" className="self-center" onClick={() => setDeleting(true)}>
            <Trash2 aria-hidden="true" />
            Delete workout
          </Button>
        )}
      </div>
    </div>
  )
}
