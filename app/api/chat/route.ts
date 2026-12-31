import { requireWriter } from "@/lib/auth"
import { hasApiKey, streamReply } from "@/lib/chat/claude"
import { COACH_DAILY_USER_CAP, takeCoachTurn } from "@/lib/coach/store"

const MESSAGE_MAX_CHARS = 4000

function refuse(status: number, error: string) {
  return Response.json({ error }, { status })
}

export async function POST(request: Request) {
  const writer = await requireWriter()
  if (!writer.ok) return refuse(403, writer.error)

  const body = await request.json().catch(() => null)
  const message = typeof body?.message === "string" ? body.message.trim() : ""
  if (!message) return refuse(400, "Say something first.")
  if (message.length > MESSAGE_MAX_CHARS) {
    return refuse(400, `That message is too long. Keep it to ${MESSAGE_MAX_CHARS} characters or fewer.`)
  }

  if (!hasApiKey()) return refuse(500, "The API key is missing. Add ANTHROPIC_API_KEY to .env.local.")

  if (!writer.isOwner) {
    try {
      const turn = await takeCoachTurn()
      if (turn === "user") {
        return refuse(429, `That's the ${COACH_DAILY_USER_CAP} messages for today. Try again tomorrow.`)
      }
      if (turn === "total") {
        return refuse(429, "The coach is at its limit for today. Try again tomorrow.")
      }
    } catch (error) {
      console.error("Daily limit check failed:", error)
      return refuse(500, "Couldn't check your daily limit. Try again.")
    }
  }

  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for await (const event of streamReply(message, request.signal)) {
        if (request.signal.aborted) return
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"))
      }
      if (!request.signal.aborted) controller.close()
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}
