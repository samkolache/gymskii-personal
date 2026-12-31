import { z } from "zod"
import type { Exercise } from "@/app/components/mobile/ExerciseListCard"
import { deleteWorkoutSession, saveWorkout } from "@/app/workout/actions"
import { defineAction, toActionResult } from "@/lib/chat/defineAction"
import { findByName } from "@/lib/chat/findByName"
import { day, formatLoad } from "@/lib/coach/snapshot"
import { getAllExercises } from "@/lib/exercises"
import { TIME_ZONE } from "@/lib/health"
import { formatDuration, formatSessionDay, getSession } from "@/lib/workout-history"

const POUNDS_PER_KG = 2.20462262
const MINUTE_MS = 60_000
const SETS_MAX = 100

const requestedExercise = z.object({
  exercise_name: z
    .string()
    .trim()
    .min(1)
    .describe(
      "The name from the training summary if it's clear which exercise they mean, otherwise their own words.",
    ),
  weight_unit: z
    .enum(["lb", "kg"])
    .default("lb")
    .describe("The unit they used. Send their number as it is: the app converts kg to pounds."),
  sets: z
    .array(
      z.object({
        count: z.number().int().min(1).max(20).describe("How many sets in a row were the same."),
        weight: z
          .number()
          .min(0)
          .max(2000)
          .optional()
          .describe(
            "The weight they gave. For exercises that count body weight, only the weight added to it. Leave it out if they gave none.",
          ),
        reps: z.number().int().min(1).max(200).describe("The reps in each of these sets."),
      }),
    )
    .min(1)
    .max(20)
    .describe("The sets in the order done. Three sets of 135 for 8 is one entry with count 3."),
})

type SessionSet = { count: number; weightLb: number; weightKg?: number; reps: number }

type SessionExercise = {
  id: string
  name: string
  countsBodyweight: boolean
  sets: SessionSet[]
}

function roundWeight(weight: number) {
  return Math.round(weight * 100) / 100
}

function readExercise(
  library: Exercise[],
  { exercise_name, weight_unit, sets }: z.output<typeof requestedExercise>,
): SessionExercise | string {
  const exercise = findByName(library, exercise_name, "exercise")
  if (typeof exercise === "string") return exercise

  const { id, name, countsBodyweight, equipment } = exercise
  const canSkipWeight = countsBodyweight || equipment === "Bodyweight"
  if (!canSkipWeight && sets.some((set) => set.weight === undefined)) {
    return `Nothing was proposed. A set of ${name} has no weight. Ask what they lifted.`
  }

  return {
    id,
    name,
    countsBodyweight,
    sets: sets.map(({ count, weight = 0, reps }) =>
      weight_unit === "kg"
        ? { count, weightLb: roundWeight(weight * POUNDS_PER_KG), weightKg: weight, reps }
        : { count, weightLb: roundWeight(weight), reps },
    ),
  }
}

function countSets(exercises: SessionExercise[]) {
  return exercises.flatMap(({ sets }) => sets).reduce((total, { count }) => total + count, 0)
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

function describeSets({ sets, countsBodyweight }: SessionExercise) {
  return sets
    .map(({ count, weightLb, weightKg, reps }) => {
      const load = formatLoad(weightLb, countsBodyweight)
      const kilograms = weightKg ? ` (${weightKg}\u00a0kg)` : ""
      return `${plural(count, "set")} of ${load} × ${reps}${kilograms}`
    })
    .join("\n")
}

function startTime(now: Date, durationMinutes: number | null) {
  const start = new Date(now.getTime() - (durationMinutes ?? 0) * MINUTE_MS)
  const startedToday = day(start.toISOString()) === day(now.toISOString())
  return startedToday ? start : now
}

function describePrs(prCount: number | null) {
  if (prCount === null) return "The PRs couldn't be counted, so check your progress."
  if (prCount === 0) return "No new PRs this time."
  return `${plural(prCount, "new PR")}.`
}

export const sessionActions = [
  defineAction({
    name: "log_session",
    description:
      "Propose logging a workout they did today, with every exercise in one call. It can't log another day: if they did it on an earlier date, don't call this. Say that isn't supported yet, and don't suggest logging it as today's. Send only weights and reps they gave you, never a guess or a number from their history unless they say to use it. If a weight, reps or the duration is missing, ask for everything missing in one message first. Every exercise must be in their library. If one isn't, offer to add it first. '135x8' is weight then reps, and '3x8' is sets then reps. Assisted reps, with weight taken off, can't be logged. It isn't linked to a saved workout. Nothing is logged unless they press Confirm, and then the card says how many PRs were set, so don't promise one.",
    schema: z.object({
      performed_on: z.iso
        .date()
        .describe("The day they did it, as YYYY-MM-DD. Today's date unless they said another day."),
      exercises: z
        .array(requestedExercise)
        .min(1)
        .max(30)
        .describe("Each exercise once, in the order done."),
      duration_minutes: z
        .number()
        .int()
        .min(1)
        .max(600)
        .nullable()
        .describe("How long the workout took. Send null only if you asked and they didn't say."),
      notes: z
        .string()
        .trim()
        .max(500)
        .default("")
        .describe("Notes they asked to save with the workout, in their words."),
    }),
    propose: async ({ performed_on, exercises: requested, duration_minutes, notes }) => {
      const now = new Date().toISOString()
      const today = day(now)
      if (performed_on !== today) {
        return `Nothing was proposed. Only a workout done today, ${today}, can be logged. Tell them other dates aren't supported yet.`
      }

      const library = await getAllExercises()
      const found = requested.map((exercise) => readExercise(library, exercise))
      const problems = found.filter((match) => typeof match === "string")
      if (problems.length > 0) return problems.join("\n")

      const exercises = found.filter((match) => typeof match !== "string")
      if (new Set(exercises.map(({ id }) => id)).size < exercises.length) {
        return "Nothing was proposed. The same exercise is listed twice. Put all its sets in one entry."
      }
      const setCount = countSets(exercises)
      if (setCount > SETS_MAX) {
        return `Nothing was proposed. That's ${setCount} sets, and one workout can have ${SETS_MAX}. Check the number with them.`
      }

      return {
        input: { day: today, exercises, durationMinutes: duration_minutes, notes },
        preview: {
          title: "Log a workout",
          rows: [
            { label: "Date", value: formatSessionDay(now) },
            {
              label: "Duration",
              value: duration_minutes ? formatDuration(duration_minutes) : "Not given",
            },
            ...exercises.map((exercise) => ({
              label: exercise.name,
              value: describeSets(exercise),
            })),
            { label: "Total sets", value: String(setCount) },
            ...(notes ? [{ label: "Notes", value: notes }] : []),
          ],
        },
      }
    },
    run: async ({ day: proposedDay, exercises, durationMinutes, notes }) => {
      const now = new Date()
      if (day(now.toISOString()) !== proposedDay) {
        return {
          ok: false,
          error: "This preview is from an earlier day, and the coach can only log a workout for today. Nothing was logged.",
        }
      }

      const library = await getAllExercises()
      const changed = exercises.filter(({ id, name, countsBodyweight }) => {
        const saved = library.find((exercise) => exercise.id === id)
        return saved?.name !== name || saved.countsBodyweight !== countsBodyweight
      })
      if (changed.length > 0) {
        const names = changed.map(({ name }) => name).join(", ")
        return {
          ok: false,
          error: `Changed or deleted after this preview was made: ${names}. Nothing was logged. Ask for a new one.`,
        }
      }

      const result = await saveWorkout({
        workoutId: null,
        startedAt: startTime(now, durationMinutes).toISOString(),
        durationSeconds: durationMinutes && durationMinutes * 60,
        notes,
        sets: exercises.flatMap(({ id, sets }) =>
          sets.flatMap(({ count, weightLb, reps }) =>
            Array.from({ length: count }, () => ({ exerciseId: id, weightLb, reps })),
          ),
        ),
      })
      if (!result.ok) return toActionResult(result, "")

      const logged = plural(countSets(exercises), "set")
      return {
        ok: true,
        message: `Your workout is logged with ${logged}. ${describePrs(result.prCount)}`,
      }
    },
  }),

  defineAction({
    name: "delete_session",
    description:
      "Propose deleting one logged workout session and all its sets. Take the id from the training summary or list_sessions. If more than one session fits what they said, such as two on the same day, ask which one. Their PRs are corrected to match the sets that are left. It can't delete single sets. Nothing is deleted unless they press Confirm.",
    schema: z.object({
      session_id: z.string().describe("The id from the training summary or list_sessions."),
    }),
    propose: async ({ session_id }) => {
      const session = await getSession(session_id)
      if (!session) {
        return "Nothing was proposed. No session has that id. Use list_sessions to find it."
      }

      const { id, title, isUntitled, performedAt, durationMinutes, setCount, exercises } = session
      const started = new Date(performedAt).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: TIME_ZONE,
      })
      return {
        input: { id },
        preview: {
          title: "Delete a logged workout",
          rows: [
            { label: "Workout", value: isUntitled ? "Untitled workout" : title },
            { label: "Started", value: started },
            { label: "Duration", value: formatDuration(durationMinutes) },
            { label: "Exercises", value: exercises.map(({ name }) => name).join(", ") || "None" },
            { label: "Sets", value: String(setCount) },
            { label: "PRs", value: "Corrected to match the sets that are left" },
          ],
        },
      }
    },
    run: async ({ id }) =>
      toActionResult(
        await deleteWorkoutSession(id),
        "The workout and its sets were deleted, and your PRs were corrected.",
      ),
  }),
]
