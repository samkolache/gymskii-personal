import { dataUserId } from "@/lib/auth"
import type { ActionPreview, ProposedAction } from "@/lib/chat/types"
import { supabaseAdmin } from "@/lib/supabase/server"

const ACTION_COLUMNS = "id, tool, preview, status, outcome"
const TABLE_MISSING = ["PGRST205", "42P01"]

export type ReplyIds = { conversationId: string; messageId: string }

export type ClaimedAction = ProposedAction & { input: unknown }

export async function createAction(
  reply: ReplyIds,
  tool: string,
  input: object,
  preview: ActionPreview,
  blocked?: string,
): Promise<ProposedAction> {
  const { data, error } = await supabaseAdmin
    .from("coach_actions")
    .insert({
      user_id: await dataUserId(),
      conversation_id: reply.conversationId,
      message_id: reply.messageId,
      tool,
      input,
      preview,
      status: blocked ? "failed" : "pending",
      outcome: blocked ?? null,
    })
    .select(ACTION_COLUMNS)
    .single()

  if (error) throw new Error(error.message)
  return data as ProposedAction
}

export async function getActionsByMessage(conversationId: string) {
  const { data, error } = await supabaseAdmin
    .from("coach_actions")
    .select(`${ACTION_COLUMNS}, message_id`)
    .eq("user_id", await dataUserId())
    .eq("conversation_id", conversationId)
    .order("created_at")

  if (error && !TABLE_MISSING.includes(error.code)) throw new Error(error.message)

  const actionsByMessage = new Map<string, ProposedAction[]>()
  for (const { message_id, ...action } of data ?? []) {
    const actions = actionsByMessage.get(message_id) ?? []
    actionsByMessage.set(message_id, [...actions, action as ProposedAction])
  }
  return actionsByMessage
}

export async function getAction(id: string): Promise<ProposedAction | null> {
  const { data, error } = await supabaseAdmin
    .from("coach_actions")
    .select(ACTION_COLUMNS)
    .eq("user_id", await dataUserId())
    .eq("id", id)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data as ProposedAction | null
}

export async function claimAction(
  id: string,
  status: "running" | "cancelled",
): Promise<ClaimedAction | null> {
  const { data, error } = await supabaseAdmin
    .from("coach_actions")
    .update({ status })
    .eq("user_id", await dataUserId())
    .eq("id", id)
    .eq("status", "pending")
    .select(`${ACTION_COLUMNS}, input`)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data as ClaimedAction | null
}

export async function finishAction(id: string, status: "done" | "failed", outcome: string) {
  const { error } = await supabaseAdmin
    .from("coach_actions")
    .update({ status, outcome })
    .eq("user_id", await dataUserId())
    .eq("id", id)
    .eq("status", "running")

  if (error) console.error("Couldn't save how the change ended:", error.message)
}
