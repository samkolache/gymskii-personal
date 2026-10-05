import type { MuscleGroup } from "@/lib/muscle-groups"
import type { WorkoutExercise } from "@/lib/workout-history"

// The cards the coach can show above a reply. Kept free of server imports so
// the chat UI and components/registry-ui can share it.
//
// A card's props are the rows as they were when it was shown, stored with the
// message, so an old chat reads the same after the log has moved on.

export type TrendPoint = {
  // YYYY-MM-DD, and the same day as "Sep 28".
  date: string
  label: string
  // Best estimated 1RM of the day, in pounds.
  oneRm: number
  // The set that earned it, e.g. "47.5 lb × 6".
  top: string
}

export type ExerciseTrendProps = {
  exercise: string
  weeks: number
  // One per day trained, oldest first. Always at least two.
  points: TrendPoint[]
}

export type SessionCardProps = {
  id: string
  title: string
  // "Sun, Sep 28"
  day: string
  // "60 min", or "—" when it wasn't timed.
  duration: string
  notes: string | null
  setCount: number
  prCount: number
  exercises: WorkoutExercise[]
}

export type PrRow = {
  name: string
  // "135", "+45" for load added to a bodyweight lift, or "BW" with none.
  load: string
  reps: number
  oneRm: number
  // "Sep 28"
  date: string
}

export type PrTableProps = {
  // null when every muscle group is shown.
  muscleGroup: MuscleGroup | null
  groups: { muscleGroup: MuscleGroup; rows: PrRow[] }[]
}

export type CompareRow = {
  name: string
  // Top set as "47.5 × 6"; null when the exercise wasn't done that day.
  current: string | null
  previous: string | null
  // How the newer top set compares, by weight and then reps. null when
  // either side is missing.
  direction: "up" | "down" | "same" | null
}

export type SessionCompareProps = {
  title: string
  // "Sep 28", newer then older.
  currentDay: string
  previousDay: string
  rows: CompareRow[]
}

export type SessionListProps = {
  sessions: {
    id: string
    title: string
    // "Sun, Sep 28"
    day: string
    duration: string
    setCount: number
    prCount: number
    muscleGroups: MuscleGroup[]
  }[]
}

export type MuscleCoverageProps = {
  // The window the set counts cover.
  days: number
  // Every group with an exercise in the catalog, most sets first.
  groups: {
    muscleGroup: MuscleGroup
    sets: number
    // null when the group has never been trained.
    daysSince: number | null
  }[]
}

export type TemplateCardProps = {
  name: string
  exercises: {
    name: string
    muscleGroup: MuscleGroup
    // "3×10" or "3 sets"; null when no target is set.
    target: string | null
    // False for an exercise that has never been logged.
    logged: boolean
  }[]
}

export type StatTilesProps = {
  tiles: {
    label: string
    // Already formatted: "6", "7h 02m", "5,170".
    value: string
    // "last 28 days"
    caption: string
  }[]
}

export type NutritionDayProps = {
  // "Today" or "Yesterday".
  label: string
  isToday: boolean
  rows: {
    label: "Calories" | "Protein" | "Carbs" | "Fat"
    eaten: number
    // null when no goal is set.
    goal: number | null
    unit: "kcal" | "g"
  }[]
}

export type HealthMetric = "calories" | "protein" | "sleep" | "steps"

export type HealthWeekProps = {
  // "all" is the table of everything.
  metric: HealthMetric | "all"
  // The daily goal for a single metric, where one exists.
  goal: number | null
  // Oldest first.
  days: {
    date: string
    // "Mon"
    label: string
    isToday: boolean
    // null when no food was logged — unknown, not zero.
    calories: number | null
    protein: number | null
    // null when no sleep was recorded.
    sleepMinutes: number | null
    steps: number
  }[]
}

export type ProfileCardProps = {
  name: string
  // Age, height, bodyweight, level — whichever are set.
  stats: { label: string; value: string }[]
  goals: string[]
  // Daily calorie and macro goals — whichever are set.
  targets: { label: string; value: string }[]
}

export type MemoryCardProps = {
  notes: string[]
}

// The one card the coach writes rather than the database: a proposed workout.
export type PlanCardProps = {
  title: string
  exercises: {
    name: string
    // False when it isn't in the exercise library yet.
    inLibrary: boolean
    sets: number
    // "8" or "8-10"
    reps: string
    // "47.5 lb", or null to leave the load open.
    weight: string | null
    note: string | null
  }[]
}

export type CoachComponent =
  | { name: "exercise_trend"; props: ExerciseTrendProps }
  | { name: "session_card"; props: SessionCardProps }
  | { name: "session_compare"; props: SessionCompareProps }
  | { name: "session_list"; props: SessionListProps }
  | { name: "pr_table"; props: PrTableProps }
  | { name: "muscle_coverage"; props: MuscleCoverageProps }
  | { name: "template_card"; props: TemplateCardProps }
  | { name: "stat_tiles"; props: StatTilesProps }
  | { name: "nutrition_day"; props: NutritionDayProps }
  | { name: "health_week"; props: HealthWeekProps }
  | { name: "profile_card"; props: ProfileCardProps }
  | { name: "memory_card"; props: MemoryCardProps }
  | { name: "plan_card"; props: PlanCardProps }
