import { asUser, requireWriter } from "@/lib/auth"
import { cancelAction, confirmAction } from "@/lib/chat/actions"
import { isUuid } from "@/lib/chat/store"

function refuse(status: number, error: string) {
  return Response.json({ error }, { status })
}

export async function POST(request: Request) {
  const writer = await requireWriter()
  if (!writer.ok) return refuse(403, writer.error)

  const body = await request.json().catch(() => null)
  const id = String(body?.id)
  const decision = body?.decision
  if (!isUuid(id)) return refuse(400, "Which change?")
  if (decision !== "confirm" && decision !== "cancel") return refuse(400, "Confirm or cancel?")

  return asUser(writer.userId, async () => {
    try {
      const action = decision === "confirm" ? await confirmAction(id) : await cancelAction(id)
      if (!action) return refuse(404, "This change no longer exists. Its chat may have been deleted.")
      return Response.json({ action })
    } catch (error) {
      console.error("Deciding on a proposed change failed:", error)
      return refuse(500, "Couldn't reach your data. Press the button again. It can't run twice.")
    }
  })
}
