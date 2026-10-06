import { dataUserId } from "@/lib/auth"
import { DEMO_CHAT_TITLE } from "@/lib/demo"
import { getProfile } from "@/lib/profile"
import { supabaseAdmin } from "@/lib/supabase/server"
import type { CoachComponent } from "@/lib/coach/components"

// Server-only: reads and writes through the service-role client, so every
// query scopes itself to the viewer by hand.
//
// The coach tables from supabase/0003_coach.sql and 0006_coach_conversations.sql. Stats never land here —
// lib/coach/snapshot.ts reads those live.

export type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  // The cards shown above a reply. Always empty on the user's side.
  components: CoachComponent[]
}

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
// Chat history
// ---------------------------------------------------------------------------

export type ConversationSummary = {
  id: string
  title: string
  updatedAt: string
}

const TITLE_MAX_CHARS = 80

// A conversation is named after its first question.
export function titleFrom(text: string) {
  return text.replace(/\s+/g, " ").trim().slice(0, TITLE_MAX_CHARS)
}

// Most recently active first.
export async function listConversations(limit = 50): Promise<ConversationSummary[]> {
  const { data, error } = await supabaseAdmin
    .from("coach_conversations")
    .select("id, title, updated_at")
    .eq("user_id", await dataUserId())
    .order("updated_at", { ascending: false })
    .limit(limit)

  if (error) throw new Error(error.message)
  return data.map((c) => ({ id: c.id, title: c.title, updatedAt: c.updated_at }))
}

// The conversation the demo shows, picked by title in lib/demo.ts. null when
// no chat has that title.
export async function getDemoConversation(): Promise<ConversationSummary | null> {
  const { data, error } = await supabaseAdmin
    .from("coach_conversations")
    .select("id, title, updated_at")
    .eq("user_id", await dataUserId())
    .ilike("title", DEMO_CHAT_TITLE)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data && { id: data.id, title: data.title, updatedAt: data.updated_at }
}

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

export async function conversationExists(id: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("coach_conversations")
    .select("id")
    .eq("user_id", await dataUserId())
    .eq("id", id)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data !== null
}

export async function createConversation(title: string): Promise<ConversationSummary> {
  const { data, error } = await supabaseAdmin
    .from("coach_conversations")
    .insert({ user_id: await dataUserId(), title })
    .select("id, title, updated_at")
    .single()

  if (error) throw new Error(error.message)
  return { id: data.id, title: data.title, updatedAt: data.updated_at }
}

// One conversation's most recent messages, oldest first.
export async function getMessages(conversationId: string, limit: number): Promise<ChatMessage[]> {
  const { data, error } = await supabaseAdmin
    .from("coach_messages")
    .select("id, role, content, components")
    .eq("user_id", await dataUserId())
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(limit)

  if (error) throw new Error(error.message)
  return (data as ChatMessage[]).reverse()
}

export async function appendMessage(
  conversationId: string,
  role: ChatMessage["role"],
  content: string,
  components: CoachComponent[] = [],
) {
  const { error } = await supabaseAdmin
    .from("coach_messages")
    .insert({ user_id: await dataUserId(), conversation_id: conversationId, role, content, components })

  if (error) throw new Error(error.message)

  // Moves the conversation to the top of the list. Not worth failing the
  // message over.
  await supabaseAdmin
    .from("coach_conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("user_id", await dataUserId())
    .eq("id", conversationId)
}

// Deletes one conversation and, by cascade, its messages. Memory is kept.
export async function deleteConversation(id: string) {
  const { error } = await supabaseAdmin
    .from("coach_conversations")
    .delete()
    .eq("user_id", await dataUserId())
    .eq("id", id)

  if (error) throw new Error(error.message)
}

// What the chat header and greeting show about the data the coach reads.
export type CoachContext = {
  firstName: string | null
  sessionCount: number
  hasGoals: boolean
}

export async function getCoachContext(): Promise<CoachContext> {
  const [profile, sessions] = await Promise.all([
    getProfile(),
    supabaseAdmin
      .from("workout_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", await dataUserId()),
  ])

  if (sessions.error) throw new Error(sessions.error.message)

  return {
    firstName: profile?.firstName ?? null,
    sessionCount: sessions.count ?? 0,
    hasGoals: (profile?.mainGoals.length ?? 0) > 0,
  }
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
