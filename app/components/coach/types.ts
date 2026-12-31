import type { Conversation } from "@/lib/chat/types"

export type { ChatMessage, Conversation } from "@/lib/chat/types"

export type ChatStatus = "loading" | "idle" | "sending" | "streaming" | "error"

export type ChatHistoryState = {
  status: "loading" | "ready" | "error"
  conversations: Conversation[]
  error: string | null
}

export type DeleteChatResult = { ok: true } | { ok: false; error: string }
