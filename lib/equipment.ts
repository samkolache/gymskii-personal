// Mirrors the `equipment_type` enum in supabase/schema.sql.
export const EQUIPMENT_TYPES = [
  "Barbell",
  "Dumbbell",
  "Cable",
  "Machine",
  "Smith Machine",
  "Kettlebell",
  "Bodyweight",
  "Band",
  "Other",
] as const

export type EquipmentType = (typeof EQUIPMENT_TYPES)[number]
