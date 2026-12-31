import Anthropic from "@anthropic-ai/sdk"
import type { ChatEvent } from "@/lib/chat/events"
import { buildSystem } from "@/lib/chat/instructions"
import { runTool, toolDefinitions } from "@/lib/chat/tools"
import type { ChatMessage } from "@/lib/chat/types"

const MODEL = "claude-sonnet-5-5"

const TOOL_ROUND_LIMIT = 6
const NO_MORE_TOOLS =
  "You can't use more tools for this reply. Answer now with what you have, and say what you couldn't check."

let client: Anthropic | undefined

function getClient() {
  return (client ??= new Anthropic())
}

export function hasApiKey() {
  return Boolean(process.env.ANTHROPIC_API_KEY)
}

function toClaudeMessages(history: ChatMessage[], message: string): Anthropic.MessageParam[] {
  const firstQuestion = history.findIndex((m) => m.role === "user")
  const earlier = firstQuestion === -1 ? [] : history.slice(firstQuestion)

  return [
    ...earlier.map(({ role, content }) => ({ role, content })),
    { role: "user", content: message },
  ]
}

export async function* streamReply(
  history: ChatMessage[],
  message: string,
  signal: AbortSignal,
): AsyncGenerator<ChatEvent> {
  try {
    const system = await buildSystem()
    const messages = toClaudeMessages(history, message)
    let hasText = false

    for (let round = 0; round <= TOOL_ROUND_LIMIT; round++) {
      const stream = getClient().messages.stream(
        {
          model: MODEL,
          max_tokens: 16000,
          output_config: { effort: "medium" },
          system,
          tools: toolDefinitions,
          tool_choice: { type: round < TOOL_ROUND_LIMIT ? "auto" : "none" },
          messages,
        },
        { signal },
      )
      let paragraphBreak = ""

      for await (const event of stream) {
        if (event.type === "content_block_start") {
          if (event.content_block.type === "tool_use") {
            yield { type: "tool", name: event.content_block.name }
          }
          if (event.content_block.type === "text" && hasText) paragraphBreak = "\n\n"
        }
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          yield { type: "text", delta: paragraphBreak + event.delta.text }
          paragraphBreak = ""
          hasText = true
        }
      }

      const response = await stream.finalMessage()
      if (response.stop_reason === "refusal") {
        yield { type: "error", message: "The coach can't help with that one." }
      }
      if (response.stop_reason !== "tool_use") return

      const calls = response.content.filter((block) => block.type === "tool_use")
      const results: Anthropic.ContentBlockParam[] = await Promise.all(calls.map(runTool))
      if (round === TOOL_ROUND_LIMIT - 1) results.push({ type: "text", text: NO_MORE_TOOLS })

      messages.push(
        { role: "assistant", content: response.content },
        { role: "user", content: results },
      )
    }
  } catch (error) {
    if (signal.aborted) return
    console.error("Chat reply failed:", error)
    yield { type: "error", message: describeError(error) }
  }
}

function describeError(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) {
    return "The Anthropic API key was rejected. Check ANTHROPIC_API_KEY."
  }
  if (error instanceof Anthropic.RateLimitError) {
    return "The coach is getting too many requests. Try again in a moment."
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return "Couldn't reach the coach. Try again."
  }
  if (error instanceof Anthropic.APIError) {
    return "The coach hit an error. Try again."
  }
  return "Something went wrong. Try again."
}
