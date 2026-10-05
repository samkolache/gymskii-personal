import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { DEMO_COOKIE } from "@/lib/demo"
import { saveRefreshToken } from "@/lib/health"
import { createSessionClient } from "@/lib/supabase/session"

// GET /auth/callback — where Supabase lands after the Google consent screen.
// Trades the code for a session and keeps the Google refresh token that came
// with it, which is what reads the Fitbit data from then on.
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code")
  if (!code) redirect("/login?error=1")

  const supabase = await createSessionClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)
  if (error || !data.session) redirect("/login?error=1")

  const { provider_refresh_token: refreshToken, user } = data.session
  if (refreshToken) {
    // Signing in still works without it; the Fitbit tiles stay blank until a
    // reconnect from /api/health/connect.
    await saveRefreshToken(user.id, refreshToken).catch((e) =>
      console.error("Could not store the Fitbit connection:", e),
    )
  }

  ;(await cookies()).delete(DEMO_COOKIE)
  redirect("/")
}
