import type { ChatHistoryState, ChatMessage, ChatStatus } from "./types"

export type ChatAction = "send" | "stop" | "open" | "new" | "history" | "delete"

type ChatState = {
  lastAction: ChatAction | null
  lastMessage: ChatMessage | undefined
  status: ChatStatus
  activity?: string | null
  history: ChatHistoryState
  deleting: boolean
}

export function getAnnouncement({
  lastAction,
  lastMessage,
  status,
  activity,
  history,
  deleting,
}: ChatState) {
  if (deleting) return "Deleting chat…"
  if (lastAction === "delete") return "Chat deleted."
  if (lastAction === "history") return describeHistory(history)

  if (status === "loading") return "Loading chat…"
  if (status === "sending" || status === "streaming") return describeProgress(lastMessage, activity)
  if (status === "error") return ""

  if (lastAction === "open") return "Chat opened."
  if (lastAction === "new") return "New chat."
  if (lastAction === "stop") return "Reply stopped."
  if (lastAction === "send") return describeReply(lastMessage)
  return ""
}

function describeHistory(history: ChatHistoryState) {
  if (history.status === "loading") return "Loading chats…"
  if (history.status === "error") return ""
  return count(history.conversations.length, "chat")
}

function describeProgress(reply: ChatMessage | undefined, activity?: string | null) {
  if (activity) return activity
  if (reply?.content) return ""
  return reply?.components.length ? "Card added. Still replying…" : "Thinking…"
}

function describeReply(reply: ChatMessage | undefined) {
  if (reply?.role !== "assistant") return ""
  const cards = reply.components.length
  return cards ? `Coach said, with ${count(cards, "card")}: ${reply.content}` : `Coach said: ${reply.content}`
}

function count(total: number, noun: string) {
  return `${total} ${noun}${total === 1 ? "" : "s"}`
}
