import type {
  ExerciseTrendProps,
  HealthWeekProps,
  MemoryCardProps,
  MuscleCoverageProps,
  NutritionDayProps,
  PlanCardProps,
  PrTableProps,
  ProfileCardProps,
  SessionCardProps,
  SessionCompareProps,
  SessionListProps,
  StatTilesProps,
  TemplateCardProps,
} from "@/lib/coach/components"

// Fixture data for the coach registry cards. Shaped like what the server sends.

export const exerciseTrend: ExerciseTrendProps = {
  exercise: "Incline dumbbell press",
  weeks: 8,
  points: [
    { date: "2026-08-03", label: "Aug 3", oneRm: 58, top: "45 lb × 8" },
    { date: "2026-08-10", label: "Aug 10", oneRm: 60.5, top: "47.5 lb × 7" },
    { date: "2026-08-17", label: "Aug 17", oneRm: 61.8, top: "47.5 lb × 8" },
    { date: "2026-08-31", label: "Aug 31", oneRm: 63.3, top: "50 lb × 7" },
    { date: "2026-09-14", label: "Sep 14", oneRm: 65, top: "50 lb × 8" },
    { date: "2026-09-28", label: "Sep 28", oneRm: 68.6, top: "52.5 lb × 8" },
  ],
}

export const sessionCard: SessionCardProps = {
  id: "s1",
  title: "Push day",
  day: "Sun, Sep 28",
  duration: "62 min",
  notes: "Shoulder felt good. Bump incline next time.",
  setCount: 14,
  prCount: 2,
  exercises: [
    {
      id: "e1",
      name: "Incline dumbbell press",
      muscleGroup: "Chest",
      isFavorite: true,
      top: "52.5 × 8",
      isPr: true,
      sets: [
        { id: "a", n: 1, weight: "45", reps: 10, isPr: false },
        { id: "b", n: 2, weight: "50", reps: 8, isPr: false },
        { id: "c", n: 3, weight: "52.5", reps: 8, isPr: true },
      ],
    },
    {
      id: "e2",
      name: "Overhead press",
      muscleGroup: "Shoulders",
      isFavorite: false,
      top: "95 × 6",
      isPr: false,
      sets: [
        { id: "d", n: 1, weight: "85", reps: 8, isPr: false },
        { id: "e", n: 2, weight: "95", reps: 6, isPr: false },
      ],
    },
    {
      id: "e3",
      name: "Cable triceps pushdown",
      muscleGroup: "Triceps",
      isFavorite: false,
      top: "60 × 12",
      isPr: true,
      sets: [
        { id: "f", n: 1, weight: "55", reps: 12, isPr: false },
        { id: "g", n: 2, weight: "60", reps: 12, isPr: true },
      ],
    },
  ],
}

export const sessionCompare: SessionCompareProps = {
  title: "Push day",
  currentDay: "Sep 28",
  previousDay: "Sep 21",
  rows: [
    { name: "Incline dumbbell press", current: "52.5 × 8", previous: "50 × 8", direction: "up" },
    { name: "Overhead press", current: "95 × 6", previous: "95 × 6", direction: "same" },
    { name: "Dips", current: "+25 × 6", previous: "+25 × 8", direction: "down" },
    { name: "Cable fly", current: "30 × 12", previous: null, direction: null },
  ],
}

export const sessionList: SessionListProps = {
  sessions: [
    { id: "1", title: "Push day", day: "Sun, Sep 28", duration: "62 min", setCount: 14, prCount: 2, muscleGroups: ["Chest", "Shoulders", "Triceps"] },
    { id: "2", title: "Legs", day: "Fri, Sep 26", duration: "55 min", setCount: 16, prCount: 0, muscleGroups: ["Legs", "Glutes", "Calves"] },
    { id: "3", title: "Pull day", day: "Wed, Sep 24", duration: "—", setCount: 12, prCount: 1, muscleGroups: ["Back", "Biceps"] },
  ],
}

export const prTable: PrTableProps = {
  muscleGroup: null,
  groups: [
    {
      muscleGroup: "Chest",
      rows: [
        { name: "Bench press", load: "185", reps: 5, oneRm: 216, date: "Sep 20" },
        { name: "Incline dumbbell press", load: "52.5", reps: 8, oneRm: 68.6, date: "Sep 28" },
        { name: "Dips", load: "+45", reps: 6, oneRm: 54, date: "Sep 7" },
      ],
    },
    {
      muscleGroup: "Core",
      rows: [{ name: "Hanging leg raise", load: "BW", reps: 15, oneRm: 0, date: "Sep 12" }],
    },
  ],
}

export const muscleCoverage: MuscleCoverageProps = {
  days: 14,
  groups: [
    { muscleGroup: "Chest", sets: 28, daysSince: 1 },
    { muscleGroup: "Back", sets: 24, daysSince: 3 },
    { muscleGroup: "Legs", sets: 20, daysSince: 2 },
    { muscleGroup: "Shoulders", sets: 12, daysSince: 1 },
    { muscleGroup: "Biceps", sets: 8, daysSince: 3 },
    { muscleGroup: "Calves", sets: 0, daysSince: 19 },
    { muscleGroup: "Forearms", sets: 0, daysSince: null },
  ],
}

export const templateCard: TemplateCardProps = {
  name: "Push day",
  exercises: [
    { name: "Bench press", muscleGroup: "Chest", target: "4×6", logged: true },
    { name: "Incline dumbbell press", muscleGroup: "Chest", target: "3×8", logged: true },
    { name: "Overhead press", muscleGroup: "Shoulders", target: "3 sets", logged: true },
    { name: "Landmine press", muscleGroup: "Shoulders", target: null, logged: false },
  ],
}

export const statTiles: StatTilesProps = {
  tiles: [
    { label: "Workouts", value: "11", caption: "last 28 days" },
    { label: "Avg sleep", value: "7h 02m", caption: "last 28 days" },
    { label: "Avg steps", value: "5,170", caption: "last 28 days" },
  ],
}

export const nutritionDay: NutritionDayProps = {
  label: "Today",
  isToday: true,
  rows: [
    { label: "Calories", eaten: 1840, goal: 2600, unit: "kcal" },
    { label: "Protein", eaten: 142, goal: 180, unit: "g" },
    { label: "Carbs", eaten: 190, goal: 280, unit: "g" },
    { label: "Fat", eaten: 58, goal: null, unit: "g" },
  ],
}

const weekLabels = ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon"]
export const healthWeek: HealthWeekProps = {
  metric: "steps",
  goal: 8000,
  days: weekLabels.map((label, i) => ({
    date: `2026-11-0${i + 3}`,
    label,
    isToday: i === weekLabels.length - 1,
    calories: i === 4 ? null : 2200 + i * 60,
    protein: i === 4 ? null : 150 + i * 4,
    sleepMinutes: i === 2 ? null : 380 + i * 12,
    steps: [6200, 9100, 4300, 8800, 12050, 3900, 7400][i],
  })),
}

export const profileCard: ProfileCardProps = {
  name: "Sam",
  stats: [
    { label: "Age", value: "29" },
    { label: "Height", value: "5′10″" },
    { label: "Bodyweight", value: "172 lb" },
    { label: "Level", value: "Intermediate" },
  ],
  goals: ["Bench 225 by spring", "Keep sleep above 7h"],
  targets: [
    { label: "Calories", value: "2,600 kcal" },
    { label: "Protein", value: "180 g" },
  ],
}

export const memoryCard: MemoryCardProps = {
  notes: [
    "Left shoulder is cranky on flat bench — prefers a neutral grip.",
    "Trains early, usually before 7am.",
    "Wants to keep sessions under an hour.",
  ],
}

export const planCard: PlanCardProps = {
  title: "Push day — heavier",
  exercises: [
    { name: "Bench press", inLibrary: true, sets: 4, reps: "5", weight: "190 lb", note: "Up 5 lb from last week" },
    { name: "Incline dumbbell press", inLibrary: true, sets: 3, reps: "8-10", weight: "52.5 lb", note: null },
    { name: "Landmine press", inLibrary: false, sets: 3, reps: "10", weight: null, note: "Easier on the shoulder" },
  ],
}
