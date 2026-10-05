"use server"

import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { DEMO_COOKIE } from "@/lib/demo"
import { HEALTH_SCOPES } from "@/lib/health"
import { createSessionClient } from "@/lib/supabase/session"

// Google is the only way in. The Fitbit scopes ride along on the same consent
// screen, so signing in is also what connects the health data.
export async function signInWithGoogle() {
  const requestHeaders = await headers()
  const origin =
    requestHeaders.get("origin") ??
    `${requestHeaders.get("x-forwarded-proto") ?? "https"}://${requestHeaders.get("host")}`

  const supabase = await createSessionClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback`,
      scopes: HEALTH_SCOPES.join(" "),
      // offline + consent together are what make Google hand back a refresh
      // token on every sign-in, not just the first.
      queryParams: { access_type: "offline", prompt: "consent" },
    },
  })

  if (error || !data.url) redirect("/login?error=1")
  redirect(data.url)
}

// The recruiter view: the owner's dashboard, read-only. Lasts for the browser
// session.
export async function viewDemo() {
  ;(await cookies()).set(DEMO_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  })
  redirect("/")
}

// Also how a demo visitor gets back to the sign-in page.
export async function signOut() {
  const supabase = await createSessionClient()
  await supabase.auth.signOut()
  ;(await cookies()).delete(DEMO_COOKIE)
  redirect("/login")
}
