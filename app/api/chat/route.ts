import { requireWriter } from "@/lib/auth"
import { askClaude } from "@/lib/chat/claude"

// POST /api/chat { message } returns { reply }
export async function POST(request: Request) {
  const writer = await requireWriter()
  if (!writer.ok) return Response.json({ error: writer.error }, { status: 403 })

  const { message } = await request.json()
  const reply = await askClaude(message)

  return Response.json({ reply })
}
