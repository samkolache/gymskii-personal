import type { CoachComponent } from "@/lib/coach/components"

export type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  components: CoachComponent[]
}
