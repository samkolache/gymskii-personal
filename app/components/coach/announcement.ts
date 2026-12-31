import type { ChatHistoryState, ChatMessage, ChatStatus, DecisionProgress } from "./types"

export type ChatAction = "send" | "stop" | "open" | "new" | "history" | "delete" | "decide"

type ChatState = {
  lastAction: ChatAction | null
  lastMessage: ChatMessage | undefined
  status: ChatStatus
  activity?: string | null
  history: ChatHistoryState
  deleting: boolean
  decision: DecisionProgress | null
}

export function getAnnouncement({
  lastAction,
  lastMessage,
  status,
  activity,
  history,
  deleting,
  decision,
}: ChatState) {
  if (deleting) return "Deleting chat…"
  if (lastAction === "delete") return "Chat deleted."
  if (lastAction === "decide") return decision?.message ?? ""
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
  return countCards(reply) ? "Card added. Still replying…" : "Thinking…"
}

function describeReply(reply: ChatMessage | undefined) {
  if (reply?.role !== "assistant") return ""
  const cards = countCards(reply)
  const waiting = reply.actions.filter((action) => action.status === "pending").length
  return [
    cards ? `Coach said, with ${count(cards, "card")}: ${reply.content}` : `Coach said: ${reply.content}`,
    ...(waiting ? [`${count(waiting, "change")} to confirm.`] : []),
  ].join(" ")
}

function countCards(reply: ChatMessage | undefined) {
  return reply ? reply.components.length + reply.actions.length : 0
}

function count(total: number, noun: string) {
  return `${total} ${noun}${total === 1 ? "" : "s"}`
}
