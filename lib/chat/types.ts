import type { CoachComponent } from "@/lib/coach/components"

export const CUT_OFF_REPLY = "I was cut off before I could write a reply."

export type ActionStatus = "pending" | "running" | "done" | "cancelled" | "failed"

export type ActionPreview = {
  title: string
  rows: { label: string; value: string; before?: string }[]
}

export type ProposedAction = {
  id: string
  tool: string
  preview: ActionPreview
  status: ActionStatus
  outcome: string | null
}

export type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  components: CoachComponent[]
  actions: ProposedAction[]
}

export type Conversation = {
  id: string
  title: string
  updatedAt: string
}
