"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createExercise } from "@/app/exercises/actions"
import { inputClass, labelClass, selectClass } from "@/app/components/shared/fieldStyles"
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/muscle-groups"
import { EQUIPMENT_TYPES, type EquipmentType } from "@/lib/equipment"
import { cn } from "@/lib/utils"

type Draft = {
  name: string
  muscleGroup: MuscleGroup
  equipment: EquipmentType
  countsBodyweight: boolean
  isFavorite: boolean
}

const emptyDraft: Draft = {
  name: "",
  muscleGroup: MUSCLE_GROUPS[0],
  equipment: EQUIPMENT_TYPES[0],
  countsBodyweight: false,
  isFavorite: false,
}

type NewExerciseFormProps = {
  // Called after a save and on cancel — either way the form is finished with.
  onClose: () => void
  className?: string
}

export function NewExerciseForm({ onClose, className }: NewExerciseFormProps) {
  const [draft, setDraft] = useState(emptyDraft)
  const [saving, startSaving] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  // It renders under the list, so bring it into view.
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [])

  const canSave = !!draft.name.trim() && !saving

  function save() {
    if (!canSave) return
    setError(null)
    startSaving(async () => {
      try {
        const result = await createExercise(draft)
        if (!result.ok) {
          setError(result.error)
          return
        }
        onClose()
      } catch {
        setError("Could not save. Check your connection and try again.")
      }
    })
  }

  return (
    <div ref={ref} className={cn("flex flex-col gap-2.5", className)}>
      <div className="flex items-center justify-between">
        <span className={labelClass}>New exercise</span>
        <button
          type="button"
          aria-pressed={draft.isFavorite}
          aria-label="Favorite"
          onClick={() => setDraft({ ...draft, isFavorite: !draft.isFavorite })}
        >
          <Star
            className={cn(
              "size-5",
              draft.isFavorite ? "fill-warning text-warning" : "fill-border text-border",
            )}
            aria-hidden="true"
          />
        </button>
      </div>
      <Input
        autoFocus
        value={draft.name}
        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        placeholder="Exercise name"
        aria-label="Exercise name"
        maxLength={80}
        className={inputClass}
      />
      <select
        value={draft.muscleGroup}
        onChange={(e) => setDraft({ ...draft, muscleGroup: e.target.value as MuscleGroup })}
        aria-label="Muscle group"
        className={selectClass}
      >
        {MUSCLE_GROUPS.map((g) => (
          <option key={g}>{g}</option>
        ))}
      </select>
      <div className="grid grid-cols-2 gap-2.5">
        <select
          value={draft.equipment}
          onChange={(e) => setDraft({ ...draft, equipment: e.target.value as EquipmentType })}
          aria-label="Equipment"
          className={selectClass}
        >
          {EQUIPMENT_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        {/* Drives the 1RM fix — without it Pull-ups score zero. */}
        <button
          type="button"
          aria-pressed={draft.countsBodyweight}
          onClick={() => setDraft({ ...draft, countsBodyweight: !draft.countsBodyweight })}
          className={cn(
            "h-10 rounded-lg border px-2.5 text-caption",
            draft.countsBodyweight
              ? "border-primary bg-primary-subtle text-primary-text"
              : "border-input bg-surface-2 text-muted-foreground",
          )}
        >
          Uses bodyweight
        </button>
      </div>
      {error && <p className="text-caption text-danger">{error}</p>}
      <div className="flex gap-2.5 pt-0.5">
        <Button
          variant="outline"
          className="h-10 flex-1 text-paragraph"
          disabled={saving}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button className="h-10 flex-1 text-paragraph" disabled={!canSave} onClick={save}>
          {saving ? "Saving…" : "Save exercise"}
        </Button>
      </div>
    </div>
  )
}
