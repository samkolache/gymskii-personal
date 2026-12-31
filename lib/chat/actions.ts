import { z } from "zod"
import { createExercise } from "@/app/exercises/actions"
import { claimAction, finishAction, getAction } from "@/lib/chat/actionStore"
import type { ActionPreview, ProposedAction } from "@/lib/chat/types"
import { EQUIPMENT_TYPES } from "@/lib/equipment"
import { MUSCLE_GROUPS } from "@/lib/muscle-groups"

type Proposal<Input> = { input: Input; preview: ActionPreview }

type ActionResult = { ok: true; message: string } | { ok: false; error: string }

export type CoachAction = {
  name: string
  description: string
  schema: z.ZodType
  propose: (request: unknown) => Promise<Proposal<object> | string>
  run: (input: unknown) => Promise<ActionResult>
}

function defineAction<Schema extends z.ZodType, Input extends object>(action: {
  name: string
  description: string
  schema: Schema
  propose: (request: z.output<Schema>) => Promise<Proposal<Input> | string>
  run: (input: Input) => Promise<ActionResult>
}): CoachAction {
  return {
    ...action,
    propose: async (request) => action.propose(action.schema.parse(request)),
    run: (input) => action.run(input as Input),
  }
}

export const coachActions: CoachAction[] = [
  defineAction({
    name: "create_exercise",
    description:
      "Propose adding a new exercise to their library. This doesn't add it: the app shows a preview, and it's added only if they press Confirm. Use it only when they ask for the exercise to be added. If the name doesn't make the muscle group or equipment clear, ask first.",
    schema: z.object({
      name: z.string().trim().min(1).max(80).describe("The exercise name as they gave it."),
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
          { label: "Counts body weight", value: counts_bodyweight ? "Yes" : "No" },
        ],
      },
    }),
    run: async (input) => {
      const result = await createExercise(input)
      return result.ok ? { ok: true, message: `${input.name} is in your library.` } : result
    },
  }),
]

export async function cancelAction(id: string): Promise<ProposedAction | null> {
  await claimAction(id, "cancelled")
  return getAction(id)
}

export async function confirmAction(id: string): Promise<ProposedAction | null> {
  const claimed = await claimAction(id, "running")
  if (!claimed) return getAction(id)

  const { input, ...action } = claimed
  const result = await runAction(action.tool, input)
  if (!result) return action

  const status = result.ok ? "done" : "failed"
  const outcome = result.ok ? result.message : result.error
  await finishAction(id, status, outcome)
  return { ...action, status, outcome }
}

async function runAction(tool: string, input: unknown): Promise<ActionResult | null> {
  const action = coachActions.find(({ name }) => name === tool)
  if (!action) return { ok: false, error: "The coach can't make this kind of change." }

  try {
    return await action.run(input)
  } catch (error) {
    console.error(`Coach action ${tool} stopped partway:`, error)
    return null
  }
}
