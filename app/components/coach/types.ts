import type { CoachComponent } from "@/lib/coach/components"

export type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  components: CoachComponent[]
}

export type ChatStatus = "loading" | "idle" | "sending" | "streaming" | "error"
