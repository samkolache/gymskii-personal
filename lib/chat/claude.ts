import Anthropic from "@anthropic-ai/sdk"
import type { ChatEvent } from "@/lib/chat/events"
import type { ChatMessage } from "@/lib/chat/types"

const MODEL = "claude-sonnet-5-5"

const INSTRUCTIONS = `You are the AI coach inside gymskii, a strength-training tracker.
Be direct and specific, the way a good coach is in person.
You can't see the user's training data yet. If a question needs it, say so instead of guessing.
Write plain text with no markdown. Keep answers to a few short paragraphs. Weights are in pounds.`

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
    const stream = getClient().messages.stream(
      {
        model: MODEL,
        max_tokens: 16000,
        output_config: { effort: "medium" },
        system: INSTRUCTIONS,
        messages: toClaudeMessages(history, message),
      },
      { signal },
    )

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield { type: "text", delta: event.delta.text }
      }
    }

    const final = await stream.finalMessage()
    if (final.stop_reason === "refusal") {
      yield { type: "error", message: "The coach can't help with that one." }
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
