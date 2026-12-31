import Anthropic from "@anthropic-ai/sdk"

// Server-only: this file uses the API key, so never import it from a client component.

const MODEL = "claude-sonnet-5-5"

const INSTRUCTIONS = `You are the AI coach inside gymskii, a strength-training tracker.
Be direct and specific, the way a good coach is in person.
You can't see the user's training data yet. If a question needs it, say so instead of guessing.
Write plain text with no markdown. Keep answers to a few short paragraphs. Weights are in pounds.`

let client: Anthropic | undefined

// Created on first use, so a missing key only breaks the chat and not every
// file that imports this one.
function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("Missing ANTHROPIC_API_KEY in .env.local")
  }
  return (client ??= new Anthropic())
}

export async function askClaude(message: string): Promise<string> {
  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium" },
    system: INSTRUCTIONS,
    messages: [{ role: "user", content: message }],
  })

  if (response.stop_reason === "refusal") return "The coach can't help with that one."

  // The answer is a list of blocks, and some hold thinking instead of text.
  return response.content.map((block) => (block.type === "text" ? block.text : "")).join("")
}
