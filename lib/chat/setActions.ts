import { z } from "zod"
import {
  correctLoggedSet,
  type BestSet,
  type PrEffect,
  type SetNumbers,
} from "@/app/workout/actions"
import { defineAction, toActionResult } from "@/lib/chat/defineAction"
import { findByName } from "@/lib/chat/findByName"
import { getSavedSets, predictPrEffect, type SavedSet } from "@/lib/chat/savedSets"
import { toPounds } from "@/lib/chat/weights"
import { formatLoad } from "@/lib/coach/snapshot"
import { getAllExercises } from "@/lib/exercises"
import { TIME_ZONE } from "@/lib/health"

const MATCHES_SHOWN = 12
const SAME_WEIGHT_LB = 0.5

const weight = z
  .number()
  .min(0, "Weight can't be below 0.")
  .max(2000, "Weight can't be above 2000.")
const reps = z
  .number()
  .int("Reps must be a whole number.")
  .min(1, "Reps must be from 1 to 200.")
  .max(200, "Reps must be from 1 to 200.")

const correction = z.object({
  exercise_name: z
    .string()
    .trim()
    .min(1)
    .describe(
      "The name from the training summary if it's clear which exercise they mean, otherwise their own words.",
    ),
  date: z.iso
    .date()
    .optional()
    .describe("The day the set was logged, as YYYY-MM-DD. Leave it out if they didn't say."),
  set_number: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe(
      "Which set of that exercise that day, counting from 1. Only if they said which one. Never choose it for them.",
    ),
  logged_weight: weight.optional().describe("The wrong or current weight, if they gave it."),
  logged_reps: reps.optional().describe("The wrong or current reps, if they gave them."),
  new_weight: weight
    .optional()
    .describe(
      "The right weight. For exercises that count body weight, only the weight added to it. Leave it out if the weight was right.",
    ),
  new_reps: reps.optional().describe("The right reps. Leave it out if the reps were right."),
  weight_unit: z
    .enum(["lb", "kg"])
    .default("lb")
    .describe(
      "The unit for both weights. Send their numbers as they are: the app converts kg to pounds.",
    ),
})

function findMatches(sets: SavedSet[], request: z.output<typeof correction>) {
  const { date, set_number, logged_weight, logged_reps, weight_unit } = request
  const loggedLb = logged_weight === undefined ? null : toPounds(logged_weight, weight_unit)

  return sets.filter(
    (set) =>
      (!date || set.date === date) &&
      (!set_number || set.number === set_number) &&
      (loggedLb === null || Math.abs(set.weightLb - loggedLb) < SAME_WEIGHT_LB) &&
      (!logged_reps || set.reps === logged_reps),
  )
}

function isIdentical(a: SavedSet, b: SavedSet) {
  return (
    a.date === b.date &&
    a.sessionId === b.sessionId &&
    a.weightLb === b.weightLb &&
    a.bodyweightLb === b.bodyweightLb &&
    a.reps === b.reps
  )
}

function askWhich(name: string, matches: SavedSet[], countsBodyweight: boolean) {
  const newest = matches.toReversed().slice(0, MATCHES_SHOWN)
  const lines = newest.map(
    (set) =>
      `- ${set.date}, set ${set.number}: ${formatLoad(set.weightLb, countsBodyweight)} × ${set.reps}`,
  )
  return [
    `Nothing was proposed. ${matches.length} logged sets of ${name} match. List every one below to them and ask them which one. Don't choose for them. When they answer, call this again with that set's date and set_number.`,
    ...lines,
    ...(matches.length > newest.length ? ["Older matches were left out."] : []),
  ].join("\n")
}

function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: TIME_ZONE })
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

function change(label: string, before: string, value: string) {
  return before === value ? { label, value } : { label, before, value }
}

function describeBest(best: BestSet | null, countsBodyweight: boolean) {
  if (!best) return "None"
  return `${best.estimated1rm}\u00a0lb (${formatLoad(best.weightLb, countsBodyweight)} × ${best.reps})`
}

function describeOthers({ othersAdded, othersRemoved }: PrEffect) {
  return [
    othersAdded > 0 ? `${plural(othersAdded, "other set")} will become a PR.` : "",
    othersRemoved > 0 ? `${plural(othersRemoved, "other set")} will stop being a PR.` : "",
  ]
    .filter(Boolean)
    .join("\n")
}

function prRows(prs: PrEffect, countsBodyweight: boolean) {
  const others = describeOthers(prs)
  return [
    change("This set is a PR", prs.wasPr ? "Yes" : "No", prs.isPr ? "Yes" : "No"),
    ...(others ? [{ label: "Other PRs", value: others }] : []),
    change(
      "Best est. 1RM",
      describeBest(prs.bestBefore, countsBodyweight),
      describeBest(prs.bestAfter, countsBodyweight),
    ),
  ]
}

function describeSetPr({ wasPr, isPr }: PrEffect) {
  if (wasPr && isPr) return "It's still a PR."
  if (wasPr) return "It's no longer a PR."
  if (isPr) return "It's now a PR."
  return "It isn't a PR."
}

function describeResult(prs: PrEffect, countsBodyweight: boolean) {
  return [
    describeSetPr(prs),
    prs.othersAdded > 0 ? `${plural(prs.othersAdded, "other set")} became a PR.` : "",
    prs.othersRemoved > 0 ? `${plural(prs.othersRemoved, "other set")} stopped being a PR.` : "",
    `Your best est. 1RM is ${describeBest(prs.bestAfter, countsBodyweight)}.`,
  ]
    .filter(Boolean)
    .join(" ")
}

export const setActions = [
  defineAction({
    name: "correct_set",
    description:
      "Propose correcting the weight or reps of one logged set, such as a typo that made a false PR. Send only what they told you about the set, and the app finds it. Call this even if you think several sets match: nothing is proposed then, and the app lists every match so you can ask which one. It can't change a set's exercise or date, add or delete sets, or fix several sets in one call. The preview shows how their PRs change, and the PRs are corrected together with the set. Nothing changes unless they press Confirm.",
    schema: correction,
    propose: async (request) => {
      const exercise = findByName(await getAllExercises(), request.exercise_name, "exercise")
      if (typeof exercise === "string") return exercise

      const { id: exerciseId, name, countsBodyweight } = exercise
      const { new_weight, new_reps, weight_unit } = request
      if (new_weight === undefined && new_reps === undefined) {
        return "Nothing was proposed. Ask what the weight or reps should be."
      }

      const sets = await getSavedSets(exerciseId)
      const matches = findMatches(sets, request)
      const target = matches.at(-1)
      if (!target) {
        return `Nothing was proposed. No logged set of ${name} matches that. Check get_exercise_history, or ask which set they mean.`
      }
      if (!matches.every((set) => isIdentical(set, target))) {
        return askWhich(name, matches, countsBodyweight)
      }

      const before: SetNumbers = { weightLb: target.weightLb, reps: target.reps }
      const after: SetNumbers = {
        weightLb: new_weight === undefined ? before.weightLb : toPounds(new_weight, weight_unit),
        reps: new_reps ?? before.reps,
      }
      if (after.weightLb === before.weightLb && after.reps === before.reps) {
        return "Nothing was proposed. That set already has those numbers."
      }

      const isNewKilograms = weight_unit === "kg" && after.weightLb !== before.weightLb
      const kilograms = isNewKilograms ? ` (${new_weight}\u00a0kg)` : ""
      const setsThatDay = sets.filter(({ date }) => date === target.date).length
      const twins = matches.length - 1
      const prs = predictPrEffect(sets, { ...target, ...after })
      const date = formatDay(target.performedAt)

      return {
        input: { id: target.id, name, date, countsBodyweight, before, after },
        preview: {
          title: `Correct a set of ${name}`,
          rows: [
            { label: "Date", value: date },
            { label: "Set", value: `${target.number} of ${setsThatDay} that day` },
            change(
              "Weight",
              formatLoad(before.weightLb, countsBodyweight),
              `${formatLoad(after.weightLb, countsBodyweight)}${kilograms}`,
            ),
            change("Reps", String(before.reps), String(after.reps)),
            ...(twins > 0
              ? [{ label: "Same numbers that day", value: `${plural(twins, "other set")}, not changed` }]
              : []),
            ...prRows(prs, countsBodyweight),
          ],
        },
      }
    },
    run: async ({ id, name, date, countsBodyweight, before, after }) => {
      const result = await correctLoggedSet(id, before, after)
      if (!result.ok) return toActionResult(result, "")

      const numbers = `${formatLoad(after.weightLb, countsBodyweight)} × ${after.reps}`
      return {
        ok: true,
        message: `Your ${name} set on ${date} is now ${numbers}. ${describeResult(result.prs, countsBodyweight)}`,
      }
    },
  }),
]
