import { claimAction, finishAction, getAction } from "@/lib/chat/actionStore"
import type { ActionResult, CoachAction } from "@/lib/chat/defineAction"
import { exerciseActions } from "@/lib/chat/exerciseActions"
import { sessionActions } from "@/lib/chat/sessionActions"
import { setActions } from "@/lib/chat/setActions"
import type { ProposedAction } from "@/lib/chat/types"
import { workoutActions } from "@/lib/chat/workoutActions"

export const coachActions: CoachAction[] = [
  ...exerciseActions,
  ...workoutActions,
  ...sessionActions,
  ...setActions,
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
