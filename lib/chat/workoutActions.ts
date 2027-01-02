import { z } from "zod"
import {
  addExerciseToWorkout,
  createWorkout,
  deleteWorkout,
  removeExerciseFromWorkout,
} from "@/app/exercises/actions"
import { defineAction, toActionResult } from "@/lib/chat/defineAction"
import { findByName } from "@/lib/chat/findByName"
import { getAllExercises } from "@/lib/exercises"
import { getWorkoutLibrary } from "@/lib/workouts"

const workoutName = z
  .string()
  .trim()
  .min(1)
  .describe(
    "The name from the training summary if it's clear which workout they mean, otherwise their own words.",
  )

const exerciseName = z
  .string()
  .trim()
  .min(1)
  .describe(
    "The name from the training summary if it's clear which exercise they mean, otherwise their own words.",
  )

async function getWorkouts() {
  const workouts = await getWorkoutLibrary()
  return workouts.map(({ id, title, exerciseIds }) => ({ id, name: title, exerciseIds }))
}

async function findSaved(id: string) {
  const workouts = await getWorkouts()
  return workouts.find((workout) => workout.id === id)
}

function missingWorkout(name: string) {
  return { ok: false as const, error: `The workout ${name} no longer exists.` }
}

function missingExercises(names: string[]) {
  return { ok: false as const, error: `No longer in your library: ${names.join(", ")}.` }
}

export const workoutActions = [
  defineAction({
    name: "create_workout",
    description:
      "Propose saving a new workout: a name and a list of exercises to do together. Every exercise must already be in their library. If one isn't, offer to add it first. If they haven't said which exercises, ask or suggest some and let them agree. It can't store sets, reps or weights. Nothing is saved unless they press Confirm.",
    schema: z.object({
      name: z.string().trim().min(1).max(80).describe("The name for the new workout."),
      exercise_names: z
        .array(exerciseName)
        .min(1)
        .max(60)
        .describe("The exercises in the order to do them."),
    }),
    propose: async ({ name, exercise_names }) => {
      const library = await getAllExercises()
      const found = exercise_names.map((wanted) => findByName(library, wanted, "exercise"))
      const problems = found.filter((match) => typeof match === "string")
      if (problems.length > 0) return problems.join("\n")

      const exercises = found.filter((match) => typeof match !== "string")
      if (new Set(exercises).size < exercises.length) {
        return "Nothing was proposed. A workout can't have the same exercise twice."
      }

      return {
        input: { name, exercises: exercises.map((e) => ({ id: e.id, name: e.name })) },
        preview: {
          title: `Create the workout ${name}`,
          rows: exercises.map((exercise, index) => ({
            label: `Exercise ${index + 1}`,
            value: exercise.name,
          })),
        },
      }
    },
    run: async ({ name, exercises }) => {
      const library = await getAllExercises()
      const gone = exercises.filter(({ id }) => !library.some((saved) => saved.id === id))
      if (gone.length > 0) return missingExercises(gone.map((exercise) => exercise.name))

      const exerciseIds = exercises.map(({ id }) => id)
      return toActionResult(
        await createWorkout({ title: name, exerciseIds }),
        `${name} is in your workouts.`,
      )
    },
  }),

  defineAction({
    name: "delete_workout",
    description:
      "Propose deleting a saved workout. Its exercises stay in their library. Sessions logged from it are kept too, but the app shows them as Untitled workout. Nothing is deleted unless they press Confirm. This can't delete a logged session.",
    schema: z.object({ workout_name: workoutName }),
    propose: async ({ workout_name }) => {
      const [workouts, library] = await Promise.all([getWorkouts(), getAllExercises()])
      const workout = findByName(workouts, workout_name, "workout")
      if (typeof workout === "string") return workout

      const exercises = workout.exerciseIds.flatMap(
        (id) => library.find((exercise) => exercise.id === id)?.name ?? [],
      )
      return {
        input: { id: workout.id, name: workout.name },
        preview: {
          title: `Delete the workout ${workout.name}`,
          rows: [
            { label: "Exercises in it", value: exercises.join(", ") || "None" },
            { label: "Logged sessions", value: "Kept, shown as Untitled workout" },
          ],
        },
      }
    },
    run: async ({ id, name }) => {
      if (!(await findSaved(id))) return missingWorkout(name)

      return toActionResult(
        await deleteWorkout(id),
        `The workout ${name} was deleted. Logged sessions were kept.`,
      )
    },
  }),

  defineAction({
    name: "add_workout_exercise",
    description:
      "Propose adding one exercise to the end of a saved workout. The exercise must already be in their library. Call it once for each exercise. Nothing changes unless they press Confirm.",
    schema: z.object({ workout_name: workoutName, exercise_name: exerciseName }),
    propose: async ({ workout_name, exercise_name }) => {
      const [workouts, library] = await Promise.all([getWorkouts(), getAllExercises()])
      const workout = findByName(workouts, workout_name, "workout")
      if (typeof workout === "string") return workout
      const exercise = findByName(library, exercise_name, "exercise")
      if (typeof exercise === "string") return exercise
      if (workout.exerciseIds.includes(exercise.id)) {
        return `Nothing was proposed. ${exercise.name} is already in ${workout.name}.`
      }

      return {
        input: {
          workout: { id: workout.id, name: workout.name },
          exercise: { id: exercise.id, name: exercise.name },
        },
        preview: {
          title: "Add to a workout",
          rows: [
            { label: "Workout", value: workout.name },
            { label: "Exercise", value: exercise.name },
            { label: "Position", value: "Last" },
          ],
        },
      }
    },
    run: async ({ workout, exercise }) => {
      const [savedWorkout, library] = await Promise.all([findSaved(workout.id), getAllExercises()])
      if (!savedWorkout) return missingWorkout(workout.name)
      if (!library.some(({ id }) => id === exercise.id)) return missingExercises([exercise.name])

      return toActionResult(
        await addExerciseToWorkout(workout.id, exercise.id),
        `${exercise.name} is now in ${workout.name}.`,
      )
    },
  }),

  defineAction({
    name: "remove_workout_exercise",
    description:
      "Propose taking one exercise out of a saved workout. The exercise stays in their library, with its logged sets. Call it once for each exercise. Nothing changes unless they press Confirm.",
    schema: z.object({ workout_name: workoutName, exercise_name: exerciseName }),
    propose: async ({ workout_name, exercise_name }) => {
      const [workouts, library] = await Promise.all([getWorkouts(), getAllExercises()])
      const workout = findByName(workouts, workout_name, "workout")
      if (typeof workout === "string") return workout
      const inWorkout = library.filter(({ id }) => workout.exerciseIds.includes(id))
      const exercise = findByName(inWorkout, exercise_name, "exercise")
      if (typeof exercise === "string") return `In ${workout.name}: ${exercise}`

      return {
        input: {
          workout: { id: workout.id, name: workout.name },
          exercise: { id: exercise.id, name: exercise.name },
        },
        preview: {
          title: "Remove from a workout",
          rows: [
            { label: "Workout", value: workout.name },
            { label: "Exercise", value: exercise.name },
            { label: "Logged sets", value: "Kept" },
          ],
        },
      }
    },
    run: async ({ workout, exercise }) => {
      const savedWorkout = await findSaved(workout.id)
      if (!savedWorkout) return missingWorkout(workout.name)
      if (!savedWorkout.exerciseIds.includes(exercise.id)) {
        return { ok: false, error: `${exercise.name} is no longer in ${workout.name}.` }
      }

      return toActionResult(
        await removeExerciseFromWorkout(workout.id, exercise.id),
        `${exercise.name} was removed from ${workout.name}.`,
      )
    },
  }),
]
