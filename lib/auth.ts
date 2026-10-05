import { cache } from "react"
import { cookies } from "next/headers"
import { AsyncLocalStorage } from "node:async_hooks"
import { DEMO_COOKIE } from "@/lib/demo"
import { createSessionClient } from "@/lib/supabase/session"

// Server-only. Who is looking, and whose data they see.
//
//   owner  signed in with Google as OWNER_USER_ID   their own data, can write
//   user   signed in with Google as anyone else     their own data, can write
//   demo   signed out, chose the live dashboard     the owner's data, read-only
//
// Data goes through the service-role client, which bypasses RLS, so the id
// this hands back is the only thing scoping a query to one person.

const ownerUserId = process.env.OWNER_USER_ID

if (!ownerUserId) {
  throw new Error("Missing OWNER_USER_ID in .env.local")
}

export const OWNER_USER_ID = ownerUserId

export type Viewer = {
  kind: "owner" | "user" | "demo"
  // Whose rows to read — the owner's, for the demo.
  userId: string
}

// null for a visitor who is neither signed in nor in the demo; proxy.ts sends
// those to /login before a page renders. getClaims checks the token's
// signature, so a forged cookie can't name somebody else's id.
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createSessionClient()
  const { data } = await supabase.auth.getClaims()
  const id = data?.claims.sub

  if (id) return { kind: id === OWNER_USER_ID ? "owner" : "user", userId: id }

  if ((await cookies()).get(DEMO_COOKIE)?.value === "1") {
    return { kind: "demo", userId: OWNER_USER_ID }
  }
  return null
})

const pinned = new AsyncLocalStorage<string>()

// Runs `run` with the data scoped to `userId`, for code that outlives the
// request's cookies: an after() callback, or a streamed response body. Only
// ever pass an id that came from getViewer or requireWriter.
export function asUser<T>(userId: string, run: () => T): T {
  return pinned.run(userId, run)
}

// The id every read is scoped to. Outside asUser this needs the request's
// cookies, so it can't be called inside unstable_cache — resolve it first and
// pass it in.
export async function dataUserId(): Promise<string> {
  const pinnedId = pinned.getStore()
  if (pinnedId) return pinnedId

  const viewer = await getViewer()
  if (!viewer) throw new Error("Sign in to see this.")
  return viewer.userId
}

// Write paths surface a message rather than throwing, so this hands back
// either the signed-in user's id or the error to return.
export async function requireWriter(): Promise<
  { ok: true; userId: string; isOwner: boolean } | { ok: false; error: string }
> {
  const viewer = await getViewer()

  if (!viewer) return { ok: false, error: "Sign in to do that." }
  if (viewer.kind === "demo") {
    return { ok: false, error: "This is a read-only demo. Sign in to track your own training." }
  }
  return { ok: true, userId: viewer.userId, isOwner: viewer.kind === "owner" }
}
