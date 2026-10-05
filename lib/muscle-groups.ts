// Mirrors the `muscle_group` enum in supabase/schema.sql. Shared by the API
// route (as a query allowlist) and the exercise list filter.
export const MUSCLE_GROUPS = [
  "Chest",
  "Back",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Forearms",
  "Legs",
  "Glutes",
  "Calves",
  "Core",
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]
