// What POST /api/coach streams back, one JSON object per line. Kept free of
// server imports so the chat UI can share it.
import type { CoachComponent } from "@/lib/coach/components"

export type CoachEvent =
  // Sent first when the message started a new conversation.
  | { type: "conversation"; id: string; title: string }
  // A card to show above the reply. Sent before any text.
  | { type: "component"; component: CoachComponent }
  | { type: "text"; delta: string }
  // The coach is looking something up or saving to memory.
  | { type: "tool"; name: string }
  | { type: "error"; message: string }
