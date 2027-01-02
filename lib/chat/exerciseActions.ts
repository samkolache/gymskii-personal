import { z } from "zod"
import type { Exercise } from "@/app/components/mobile/ExerciseListCard"
import {
  createExercise,
  deleteExercise,
  updateExercise,
  type CreateExerciseInput,
} from "@/app/exercises/actions"
import { defineAction, toActionResult } from "@/lib/chat/defineAction"
import { findByName } from "@/lib/chat/findByName"
import { EQUIPMENT_TYPES } from "@/lib/equipment"
import { getAllExercises } from "@/lib/exercises"
import { MUSCLE_GROUPS } from "@/lib/muscle-groups"
import { getWorkoutLibrary } from "@/lib/workouts"

const FIELDS = ["name", "muscleGroup", "equipment", "countsBodyweight", "isFavorite"] as const

const FIELD_LABELS = {
  name: "Name",
  muscleGroup: "Muscle group",
  equipment: "Equipment",
  countsBodyweight: "Counts body weight",
  isFavorite: "Favorite",
}

const newName = z.string().trim().min(1).max(80)
const savedName = z
  .string()
  .trim()
  .min(1)
  .describe(
    "The name from the training summary if it's clear which exercise they mean, otherwise their own words.",
  )

function fieldsOf(exercise: Exercise): CreateExerciseInput {
  const { name, muscleGroup, equipment, countsBodyweight, isFavorite } = exercise
  return { name, muscleGroup, equipment, countsBodyweight, isFavorite }
}

function changedFields(before: CreateExerciseInput, after: CreateExerciseInput) {
  return FIELDS.filter((field) => before[field] !== after[field])
}

function showValue(value: string | boolean) {
  if (typeof value === "string") return value
  return value ? "Yes" : "No"
}

async function findSaved(id: string) {
  const exercises = await getAllExercises()
  return exercises.find((exercise) => exercise.id === id)
}

function missing(name: string) {
  return { ok: false as const, error: `${name} is no longer in your library.` }
}

function outdated(name: string) {
  return {
    ok: false as const,
    error: `${name} was changed after this preview was made. Ask for a new one.`,
  }
}

export const exerciseActions = [
  defineAction({
    name: "create_exercise",
    description:
      "Propose adding a new exercise to their library. This doesn't add it: the app shows a preview, and it's added only if they press Confirm. Use it only when they ask for the exercise to be added. If the name doesn't make the muscle group or equipment clear, ask first.",
    schema: z.object({
      name: newName.describe("The exercise name as they gave it."),
      muscle_group: z.enum(MUSCLE_GROUPS).describe("The main muscle group it trains."),
      equipment: z.enum(EQUIPMENT_TYPES),
      counts_bodyweight: z
        .boolean()
        .default(false)
        .describe("True if their body weight is part of the load, as in pull-ups or dips."),
    }),
    propose: async ({ name, muscle_group, equipment, counts_bodyweight }) => ({
      input: {
        name,
        muscleGroup: muscle_group,
        equipment,
        countsBodyweight: counts_bodyweight,
        isFavorite: false,
      },
      preview: {
        title: "Add an exercise",
        rows: [
          { label: "Name", value: name },
          { label: "Muscle group", value: muscle_group },
          { label: "Equipment", value: equipment },
          { label: "Counts body weight", value: showValue(counts_bodyweight) },
        ],
      },
    }),
    run: async (input) =>
      toActionResult(await createExercise(input), `${input.name} is in your library.`),
  }),

  defineAction({
    name: "edit_exercise",
    description:
      "Propose changing an exercise in their library: its name, muscle group, equipment, whether body weight counts, or whether it's a favorite. Send only what they asked to change, and put all changes to one exercise in one call. The app shows the old and new values, and nothing changes unless they press Confirm.",
    schema: z.object({
      exercise_name: savedName,
      new_name: newName.optional(),
      muscle_group: z.enum(MUSCLE_GROUPS).optional(),
      equipment: z.enum(EQUIPMENT_TYPES).optional(),
      counts_bodyweight: z.boolean().optional(),
      is_favorite: z.boolean().optional(),
    }),
    propose: async (request) => {
      const exercise = findByName(await getAllExercises(), request.exercise_name, "exercise")
      if (typeof exercise === "string") return exercise

      const before = fieldsOf(exercise)
      const after: CreateExerciseInput = {
        name: request.new_name ?? before.name,
        muscleGroup: request.muscle_group ?? before.muscleGroup,
        equipment: request.equipment ?? before.equipment,
        countsBodyweight: request.counts_bodyweight ?? before.countsBodyweight,
        isFavorite: request.is_favorite ?? before.isFavorite,
      }
      const changed = changedFields(before, after)
      if (changed.length === 0) {
        return `Nothing was proposed. ${before.name} already has those values.`
      }

      return {
        input: { id: exercise.id, before, after },
        preview: {
          title: `Edit ${before.name}`,
          rows: changed.map((field) => ({
            label: FIELD_LABELS[field],
            before: showValue(before[field]),
            value: showValue(after[field]),
          })),
        },
      }
    },
    run: async ({ id, before, after }) => {
      const current = await findSaved(id)
      if (!current) return missing(before.name)
      if (changedFields(before, fieldsOf(current)).length > 0) return outdated(before.name)

      return toActionResult(await updateExercise(id, after), `${after.name} was updated.`)
    },
  }),

  defineAction({
    name: "delete_exercise",
    description:
      "Propose deleting an exercise from their library, which also takes it out of their workouts. An exercise with logged sets can't be deleted: call this anyway, and the app shows a card with the reason. Nothing is deleted unless they press Confirm. To take an exercise out of one workout only, use remove_workout_exercise.",
    schema: z.object({ exercise_name: savedName }),
    propose: async ({ exercise_name }) => {
      const [exercises, workouts] = await Promise.all([getAllExercises(), getWorkoutLibrary()])
      const exercise = findByName(exercises, exercise_name, "exercise")
      if (typeof exercise === "string") return exercise

      const { id, name, muscleGroup, equipment, lastPerformedAt } = exercise
      const usedIn = workouts.filter((workout) => workout.exerciseIds.includes(id))

      return {
        input: { id, name },
        preview: {
          title: `Delete ${name}`,
          rows: [
            { label: "Muscle group", value: muscleGroup },
            { label: "Equipment", value: equipment },
            { label: "In workouts", value: usedIn.map(({ title }) => title).join(", ") || "None" },
          ],
        },
        blocked: lastPerformedAt
          ? `${name} has logged sets, so it can't be deleted.`
          : undefined,
      }
    },
    run: async ({ id, name }) => {
      const current = await findSaved(id)
      if (!current) return missing(name)
      if (current.name !== name) return outdated(name)

      return toActionResult(await deleteExercise(id), `${name} was deleted.`)
    },
  }),
]
