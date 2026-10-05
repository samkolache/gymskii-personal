import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { randomUUID } from "node:crypto"
import { requireWriter } from "@/lib/auth"
import { buildConsentUrl } from "@/lib/health"

// GET /api/health/connect — sends the signed-in user to Google's consent
// screen. Sign-in already asks for the same scopes, so this is the reconnect:
// revisit whenever the refresh token lapses (weekly while the OAuth app is in
// Testing).
export async function GET() {
  if (!(await requireWriter()).ok) redirect("/login")

  // Echoed back by Google and checked in the callback, so a consent redirect
  // that this browser didn't start is rejected.
  const state = randomUUID()

  ;(await cookies()).set("gymskii_health_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/health",
    maxAge: 600,
  })

  redirect(buildConsentUrl(state))
}
