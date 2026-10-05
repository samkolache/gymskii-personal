import { Card, CardContent, CardHeader } from "@/components/ui/card"
import type { MuscleGroup } from "@/lib/muscle-groups"
import type { EquipmentType } from "@/lib/equipment"

export type Pr = {
  weightLb: number
  reps: number
  estimated1rm: number
  achievedAt: string
}

export type Exercise = {
  id: string
  name: string
  muscleGroup: MuscleGroup
  equipment: EquipmentType
  countsBodyweight: boolean
  isFavorite: boolean
  // null until the first lift is logged
  lastPerformedAt: string | null
  pr: Pr | null
}

export function formatPr(exercise: Exercise) {
  const { pr } = exercise
  if (!pr) return "—"
  if (exercise.countsBodyweight || pr.weightLb === 0) return `${pr.reps} reps`
  return `${pr.weightLb} x ${pr.reps}`
}

// The PR set, split so a row can style the number and the unit apart.
export type BestSet = {
  // "135", "+45" for load added to a bodyweight lift, or "BW" with none.
  load: string
  reps: number
  achievedAt: string
  // "Sep 28", in the server's time zone
  date: string
}

function toBestSet({ pr, countsBodyweight }: Exercise): BestSet | null {
  if (!pr) return null
  const bodyweight = countsBodyweight || pr.weightLb === 0
  return {
    load: !bodyweight ? String(pr.weightLb) : pr.weightLb > 0 ? `+${pr.weightLb}` : "BW",
    reps: pr.reps,
    achievedAt: pr.achievedAt,
    date: new Date(pr.achievedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
  }
}

const DAY_MS = 24 * 60 * 60 * 1000

function formatLastTrained(iso: string | null) {
  if (!iso) return "—"
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS)
  return days < 1 ? "Today" : `${days}d ago`
}

// One row as client components take it. The PR and dates arrive pre-formatted
// so they never import the server-only read modules.
export type ExerciseRow = Omit<Exercise, "pr"> & {
  prLabel: string
  best: BestSet | null
  // "5d ago", or "—" when never trained
  lastLabel: string
}

export function toExerciseRow({ pr, ...exercise }: Exercise): ExerciseRow {
  const full = { ...exercise, pr }
  return {
    ...exercise,
    prLabel: formatPr(full),
    best: toBestSet(full),
    lastLabel: formatLastTrained(exercise.lastPerformedAt),
  }
}

type ExerciseListCardProps = {
  exercises: Exercise[]
}

export function ExerciseListCard({ exercises }: ExerciseListCardProps) {
  return (
    <Card style={{ background: "var(--gradient)" }}>
      <CardHeader className="border-b border-divider">
        <div className="grid grid-cols-4">
          <span className="font-bold">Group</span>
          <span className="col-span-2 font-bold">Exercise</span>
          <span className="text-right font-bold">Best PR</span>
        </div>
      </CardHeader>
      <CardContent>
        {exercises.map((exercise, i) => (
          <div key={exercise.id}>
            {i > 0 && <hr className="-mx-(--card-spacing)" />}
            <div className="grid grid-cols-4 items-center">
              <span className="min-w-0 truncate text-muted-foreground">
                {exercise.muscleGroup}
              </span>
              <span className="col-span-2 min-w-0 truncate">{exercise.name}</span>
              <span className="text-right font-mono text-primary">
                {formatPr(exercise)}
              </span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
