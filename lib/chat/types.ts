import type { CoachComponent } from "@/lib/coach/components"

export const CUT_OFF_REPLY = "I was cut off before I could write a reply."

export type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  components: CoachComponent[]
}

export type Conversation = {
  id: string
  title: string
  updatedAt: string
}
