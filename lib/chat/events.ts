import type { ProposedAction } from "@/lib/chat/types"
import type { CoachComponent } from "@/lib/coach/components"

export type ChatEvent =
  | { type: "conversation"; id: string; title: string }
  | { type: "component"; component: CoachComponent }
  | { type: "proposal"; action: ProposedAction }
  | { type: "text"; delta: string }
  | { type: "tool"; name: string }
  | { type: "error"; message: string }

export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let partialLine = ""

  while (true) {
    const { done, value } = await reader.read()
    const lines = (partialLine + decoder.decode(value, { stream: !done })).split("\n")
    partialLine = done ? "" : (lines.pop() ?? "")

    for (const line of lines) {
      if (line) yield JSON.parse(line) as ChatEvent
    }
    if (done) return
  }
}
