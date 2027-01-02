import { dataUserId } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"

// Server-only: reads and writes through the service-role client, so every
// query scopes itself to the viewer by hand.
//
// The coach's notes, daily limit and insights. Chats are in lib/chat/store.ts,
// and lib/coach/snapshot.ts reads the training stats live.

// Matches the check constraint on coach_memory.content.
export const MEMORY_MAX_CHARS = 8000

// ---------------------------------------------------------------------------
// Memory
// ---------------------------------------------------------------------------

// "" before the coach has saved anything.
export async function getMemory(): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from("coach_memory")
    .select("content")
    .eq("user_id", await dataUserId())
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data?.content ?? ""
}

export async function saveMemory(content: string) {
  const { error } = await supabaseAdmin
    .from("coach_memory")
    .upsert({ user_id: await dataUserId(), content })

  if (error) throw new Error(error.message)
}

// ---------------------------------------------------------------------------
// Daily limit
// ---------------------------------------------------------------------------

// Model calls a user can cause in any 24 hours — chat messages, plus the
// recap and weekly suggestions written for them. Everyone's are paid for with
// the owner's API key, so this is what bounds the bill; the owner is exempt.
export const COACH_DAILY_USER_CAP = 30
// The same, across everybody but the owner: the ceiling however many accounts
// sign up.
export const COACH_DAILY_TOTAL_CAP = 150

// PostgREST's "no such function" — the database is behind the code.
const UNKNOWN_FUNCTION = "PGRST202"

// Takes one of the user's turns for the day, or says which cap is spent. The
// count lives in its own table and is checked and added to in one step
// (supabase/0009_coach_usage.sql), so neither deleting chats nor sending
// several requests at once gets past it. Throws when it can't be checked:
// better no coach than an uncounted one.
export async function takeCoachTurn(): Promise<"ok" | "user" | "total"> {
  const { data, error } = await supabaseAdmin.rpc("take_coach_turn", {
    p_user_id: await dataUserId(),
    p_user_limit: COACH_DAILY_USER_CAP,
    p_total_limit: COACH_DAILY_TOTAL_CAP,
  })

  if (error) {
    throw new Error(
      error.code === UNKNOWN_FUNCTION
        ? "The coach needs migration 0009 run on the database."
        : error.message,
    )
  }
  return data === "ok" || data === "user" ? data : "total"
}

// ---------------------------------------------------------------------------
// Insights (the AI Coach card)
// ---------------------------------------------------------------------------

// The two halves run on separate clocks, so either can be missing: the recap
// until a workout is saved, the suggestions until the first weekly run.
export type Insights = {
  // The session the recap is about — or is being written about.
  sessionId: string | null
  recap: string | null
  suggestions: string | null
  suggestionsGeneratedAt: string | null
}

// null until either half has been written.
export async function getInsights(): Promise<Insights | null> {
  const { data, error } = await supabaseAdmin
    .from("coach_insights")
    .select("session_id, recap, suggestions, suggestions_generated_at")
    .eq("user_id", await dataUserId())
    .maybeSingle()

  if (error) throw new Error(error.message)
  if (!data) return null

  return {
    sessionId: data.session_id,
    recap: data.recap,
    suggestions: data.suggestions,
    suggestionsGeneratedAt: data.suggestions_generated_at,
  }
}

export async function saveRecap(sessionId: string, recap: string) {
  const { error } = await supabaseAdmin.from("coach_insights").upsert({
    user_id: await dataUserId(),
    session_id: sessionId,
    recap,
    recap_generated_at: new Date().toISOString(),
  })

  if (error) throw new Error(error.message)
}

export async function saveSuggestions(suggestions: string) {
  const { error } = await supabaseAdmin
    .from("coach_insights")
    .upsert({ user_id: await dataUserId(), suggestions })

  if (error) throw new Error(error.message)
}

// Marks which session the recap is being written for. Like the weekly stamp
// below, it's set before the model is called and put back if that call fails.
export async function setRecapSession(sessionId: string | null) {
  const { error } = await supabaseAdmin
    .from("coach_insights")
    .upsert({ user_id: await dataUserId(), session_id: sessionId })

  if (error) throw new Error(error.message)
}

// The newest session's id, or null before the first workout.
export async function getLatestSessionId(): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from("workout_sessions")
    .select("id")
    .eq("user_id", await dataUserId())
    .order("performed_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data?.id ?? null
}

// Stamps the weekly run. Set before the model is called so two page loads in
// the same moment don't both pay for it, and put back if that call fails.
export async function setSuggestionsGeneratedAt(at: string | null) {
  const { error } = await supabaseAdmin
    .from("coach_insights")
    .upsert({ user_id: await dataUserId(), suggestions_generated_at: at })

  if (error) throw new Error(error.message)
}
