"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { updateProfile } from "@/app/settings/actions"
import {
  FITNESS_LEVELS,
  FITNESS_LEVEL_LABELS,
  type FitnessLevel,
} from "@/lib/fitness-levels"
import type { ProfileForm } from "@/lib/profile"
import { cn } from "@/lib/utils"

// Native <select>, styled to match the shadcn Input
const selectClass =
  "h-10 w-full min-w-0 rounded-lg border border-input bg-surface-2 px-2.5 text-paragraph text-foreground outline-none focus-visible:border-ring"
const inputClass = "h-10 bg-surface-2 text-paragraph"
const labelClass = "text-caption uppercase tracking-wider text-muted-foreground"

type Fields = {
  firstName: string
  lastName: string
  age: string
  heightIn: string
  weightLb: string
  fitnessLevel: string
  mainGoals: string
  calorieGoal: string
  proteinGoalG: string
  carbGoalG: string
  fatGoalG: string
}

// The four daily targets, in the order the form lays them out.
const NUTRITION_GOALS = [
  { key: "calorieGoal", label: "Calories", max: 20000 },
  { key: "proteinGoalG", label: "Protein (g)", max: 2000 },
  { key: "carbGoalG", label: "Carbs (g)", max: 2000 },
  { key: "fatGoalG", label: "Fat (g)", max: 2000 },
] as const

function numberField(value: number | null) {
  return value === null ? "" : String(value)
}

function toFields(profile: ProfileForm): Fields {
  return {
    firstName: profile.firstName,
    lastName: profile.lastName ?? "",
    age: profile.age === null ? "" : String(profile.age),
    heightIn: profile.heightIn === null ? "" : String(profile.heightIn),
    weightLb: profile.weightLb === null ? "" : String(profile.weightLb),
    fitnessLevel: profile.fitnessLevel ?? "",
    mainGoals: profile.mainGoals.join(", "),
    calorieGoal: numberField(profile.calorieGoal),
    proteinGoalG: numberField(profile.proteinGoalG),
    carbGoalG: numberField(profile.carbGoalG),
    fatGoalG: numberField(profile.fatGoalG),
  }
}

// A blank field means "not set", which the columns store as NULL — parsing it
// to 0 would trip the `> 0` checks.
function toNumberOrNull(value: string): number | null {
  const trimmed = value.trim()
  return trimmed === "" ? null : Number(trimmed)
}

type ProfileFormFieldsProps = {
  profile: ProfileForm
  className?: string
}

// The profile form itself, with no surface of its own — the mobile settings
// page puts it in a card, the desktop settings modal straight on its panel.
export function ProfileFormFields({ profile, className }: ProfileFormFieldsProps) {
  const [fields, setFields] = useState(() => toFields(profile))
  const [saving, startSaving] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  // Re-sync when a save (or any revalidation) sends down new values, so the
  // form always shows what's actually stored. Compared by value rather than
  // identity, so an unrelated re-render doesn't wipe an edit in progress.
  const incoming = JSON.stringify(toFields(profile))
  const [renderedWith, setRenderedWith] = useState(incoming)
  if (renderedWith !== incoming) {
    setRenderedWith(incoming)
    setFields(toFields(profile))
  }

  function set<K extends keyof Fields>(key: K, value: string) {
    setFields((f) => ({ ...f, [key]: value }))
    setSaved(false)
  }

  function save() {
    setError(null)
    setSaved(false)
    startSaving(async () => {
      try {
        const result = await updateProfile({
          firstName: fields.firstName,
          lastName: fields.lastName,
          age: toNumberOrNull(fields.age),
          heightIn: toNumberOrNull(fields.heightIn),
          weightLb: toNumberOrNull(fields.weightLb),
          fitnessLevel: (fields.fitnessLevel || null) as FitnessLevel | null,
          // Free text, one goal per comma.
          mainGoals: fields.mainGoals.split(",").map((g) => g.trim()).filter(Boolean),
          calorieGoal: toNumberOrNull(fields.calorieGoal),
          proteinGoalG: toNumberOrNull(fields.proteinGoalG),
          carbGoalG: toNumberOrNull(fields.carbGoalG),
          fatGoalG: toNumberOrNull(fields.fatGoalG),
        })
        if (!result.ok) {
          setError(result.error)
          return
        }
        setSaved(true)
      } catch {
        setError("Could not save. Check your connection and try again.")
      }
    })
  }

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-2">
          <span className={labelClass}>First name</span>
          <Input
            value={fields.firstName}
            onChange={(e) => set("firstName", e.target.value)}
            placeholder="First"
            maxLength={80}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className={labelClass}>Last name</span>
          <Input
            value={fields.lastName}
            onChange={(e) => set("lastName", e.target.value)}
            placeholder="Last"
            maxLength={80}
            className={inputClass}
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-2">
          <span className={labelClass}>Age</span>
          <Input
            type="number"
            inputMode="numeric"
            min={13}
            max={120}
            step={1}
            value={fields.age}
            onChange={(e) => set("age", e.target.value)}
            placeholder="—"
            className={`${inputClass} font-mono`}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className={labelClass}>Height (in)</span>
          <Input
            type="number"
            inputMode="decimal"
            min={1}
            step="0.5"
            value={fields.heightIn}
            onChange={(e) => set("heightIn", e.target.value)}
            placeholder="—"
            className={`${inputClass} font-mono`}
          />
        </label>
      </div>

      <label className="flex flex-col gap-2">
        <span className={labelClass}>Bodyweight (lb)</span>
        <Input
          type="number"
          inputMode="decimal"
          min={1}
          step="0.1"
          value={fields.weightLb}
          onChange={(e) => set("weightLb", e.target.value)}
          placeholder="—"
          className={`${inputClass} font-mono`}
        />
        <span className="text-caption text-text-tertiary">
          Bodyweight lifts score off this number — leave it stale and every pull-up PR drifts.
        </span>
      </label>

      <label className="flex flex-col gap-2">
        <span className={labelClass}>Fitness level</span>
        <select
          value={fields.fitnessLevel}
          onChange={(e) => set("fitnessLevel", e.target.value)}
          className={selectClass}
        >
          <option value="">Not set</option>
          {FITNESS_LEVELS.map((level) => (
            <option key={level} value={level}>
              {FITNESS_LEVEL_LABELS[level]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-2">
        <span className={labelClass}>Main goals</span>
        <Input
          value={fields.mainGoals}
          onChange={(e) => set("mainGoals", e.target.value)}
          placeholder="grow chest, more cardio"
          className={inputClass}
        />
        <span className="text-caption text-text-tertiary">Separate goals with commas.</span>
      </label>

      <div className="flex flex-col gap-2 border-t border-divider pt-4">
        <span className={labelClass}>Daily nutrition goals</span>
        <div className="grid grid-cols-2 gap-2.5">
          {NUTRITION_GOALS.map(({ key, label, max }) => (
            <label key={key} className="flex flex-col gap-2">
              <span className="text-caption text-muted-foreground">{label}</span>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={max}
                step={1}
                value={fields[key]}
                onChange={(e) => set(key, e.target.value)}
                placeholder="—"
                className={`${inputClass} font-mono`}
              />
            </label>
          ))}
        </div>
        <span className="text-caption text-text-tertiary">
          The calorie tracker counts down from these — leave one blank to skip it.
        </span>
      </div>

      {error && <p className="text-caption text-danger">{error}</p>}
      {saved && !error && <p className="text-caption text-success">Profile saved.</p>}

      <Button
        className="h-12 rounded-xl text-paragraph"
        disabled={saving || !fields.firstName.trim()}
        onClick={save}
      >
        {saving ? "Saving…" : "Save profile"}
      </Button>
    </div>
  )
}
