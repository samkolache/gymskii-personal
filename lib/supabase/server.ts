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

export const supabaseAdmin = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})
