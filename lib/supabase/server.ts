import { createClient } from "@supabase/supabase-js"

// Server-only. Uses the service-role key, which bypasses RLS — never import
// this into a client component. Every table is behind RLS keyed to auth.uid(),
// so until sign-in exists the anon key returns empty arrays for everything.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !serviceRoleKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local",
  )
}

// Supabase mints a short-lived token for each request, and now and then the
// database's clock is behind the one that minted it, so it turns the request
// away as "JWT issued at future". Nothing ran, so asking again is safe, and a
// moment later the clocks agree.
const CLOCK_SKEW_RETRY_DELAYS_MS = [250, 750, 1500]

async function fetchWithClockSkewRetry(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(input, init)
    if (response.ok || attempt >= CLOCK_SKEW_RETRY_DELAYS_MS.length) return response

    const body = await response.clone().text()
    if (!body.includes("JWT issued at future")) return response

    await new Promise((resolve) => setTimeout(resolve, CLOCK_SKEW_RETRY_DELAYS_MS[attempt]))
  }
}

export const supabaseAdmin = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: fetchWithClockSkewRetry },
})
