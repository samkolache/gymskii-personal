import type { Conversation, ProposedAction } from "@/lib/chat/types"

export type { ChatMessage, Conversation, ProposedAction } from "@/lib/chat/types"

export type ChatStatus = "loading" | "idle" | "sending" | "streaming" | "error"

export type ChatHistoryState = {
  status: "loading" | "ready" | "error"
  conversations: Conversation[]
  error: string | null
}

export type DeleteChatResult = { ok: true } | { ok: false; error: string }

export type ActionDecision = "confirm" | "cancel"

export type DecideActionResult =
  | { ok: true; action: ProposedAction }
  | { ok: false; error: string }

export type DecisionProgress = { id: string; saving: boolean; message: string }
