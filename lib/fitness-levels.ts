// Mirrors the `fitness_level` enum in supabase/schema.sql. The column is
// nullable, so "not set" is absence of a value, not a member here.
export const FITNESS_LEVELS = ["beginner", "intermediate", "advanced"] as const

export type FitnessLevel = (typeof FITNESS_LEVELS)[number]

// The enum stores lowercase; the UI shouldn't.
export const FITNESS_LEVEL_LABELS: Record<FitnessLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
}
