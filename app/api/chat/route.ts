import { requireWriter } from "@/lib/auth"
import { streamReply } from "@/lib/chat/claude"

export async function POST(request: Request) {
  const writer = await requireWriter()
  if (!writer.ok) return Response.json({ error: writer.error }, { status: 403 })

  const { message } = await request.json()
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for await (const event of streamReply(message)) {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"))
      }
      controller.close()
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}
