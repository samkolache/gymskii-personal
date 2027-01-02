import { z } from "zod"
import type { ActionPreview } from "@/lib/chat/types"

type Proposal<Input> = { input: Input; preview: ActionPreview; blocked?: string }

export type ActionResult = { ok: true; message: string } | { ok: false; error: string }

type WriteResult = { ok: true } | { ok: false; error: string; isDatabaseError?: boolean }

export type CoachAction = {
  name: string
  description: string
  schema: z.ZodType
  propose: (request: unknown) => Promise<Proposal<object> | string>
  run: (input: unknown) => Promise<ActionResult>
}

export function defineAction<Schema extends z.ZodType, Input extends object>(action: {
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

export function toActionResult(result: WriteResult, message: string): ActionResult {
  if (result.ok) return { ok: true, message }
  if (result.isDatabaseError) throw new Error(result.error)
  return { ok: false, error: result.error }
}
