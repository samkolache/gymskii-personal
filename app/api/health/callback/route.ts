import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { requireWriter } from "@/lib/auth"
import { saveConnection } from "@/lib/health"

// GET /api/health/callback — where Google lands after consent. Stores the
// refresh token and returns to the dashboard.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const code = params.get("code")

  const jar = await cookies()
  const state = jar.get("gymskii_health_state")?.value
  jar.delete({ name: "gymskii_health_state", path: "/api/health" })

  const writer = await requireWriter()
  if (!writer.ok) return Response.json({ error: writer.error }, { status: 403 })
  if (!code) {
    return Response.json({ error: params.get("error") ?? "Missing code" }, { status: 400 })
  }
  if (!state || state !== params.get("state")) {
    return Response.json({ error: "State mismatch — start again from /api/health/connect" }, { status: 400 })
  }

  try {
    await saveConnection(writer.userId, code)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not connect Fitbit"
    return Response.json({ error: message }, { status: 500 })
  }

  redirect("/")
}
