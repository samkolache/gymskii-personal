import Anthropic from "@anthropic-ai/sdk"
import type { ChatEvent } from "@/lib/chat/events"


const MODEL = "claude-sonnet-5-5"

const INSTRUCTIONS = `You are the AI coach inside gymskii, a strength-training tracker.
Be direct and specific, the way a good coach is in person.
You can't see the user's training data yet. If a question needs it, say so instead of guessing.
Write plain text with no markdown. Keep answers to a few short paragraphs. Weights are in pounds.`

let client: Anthropic | undefined

function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("Missing ANTHROPIC_API_KEY in .env.local")
  }
  return (client ??= new Anthropic())
}


export async function* streamReply(message: string): AsyncGenerator<ChatEvent> {
  try {
    const stream = getClient().messages.stream({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium" },
      system: INSTRUCTIONS,
      messages: [{ role: "user", content: message }],
    })

    for await (const event of stream) {
      // Claude also streams thinking and bookkeeping events. We only want text.
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield { type: "text", delta: event.delta.text }
      }
    }

    const final = await stream.finalMessage()
    if (final.stop_reason === "refusal") {
      yield { type: "error", message: "The coach can't help with that one." }
    }
  } catch (error) {
    console.error("Chat reply failed:", error)
    yield { type: "error", message: describeError(error) }
  }
}

// Most specific first: the other three are all kinds of APIError.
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
