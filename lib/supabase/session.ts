import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

// Server-only. The signed-in visitor's Supabase client, backed by the auth
// cookies. Used for sign-in, sign-out and reading who the visitor is — data
// still goes through supabaseAdmin, scoped by hand to the id this yields.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

if (!url || !publishableKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local",
  )
}

export async function createSessionClient() {
  const jar = await cookies()

  return createServerClient(url!, publishableKey!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(toSet) {
        // Server Components can't write cookies; proxy.ts refreshes the
        // session before they render, so there's nothing to lose here.
        try {
          for (const { name, value, options } of toSet) jar.set(name, value, options)
        } catch {}
      },
    },
  })
}
