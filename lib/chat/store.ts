import { dataUserId } from "@/lib/auth"
import { getActionsByMessage } from "@/lib/chat/actionStore"
import type { ChatMessage, Conversation } from "@/lib/chat/types"
import type { CoachComponent } from "@/lib/coach/components"
import { DEMO_CHAT_TITLE } from "@/lib/demo"
import { supabaseAdmin } from "@/lib/supabase/server"

const TITLE_MAX_CHARS = 80
const CONVERSATION_LIST_LIMIT = 50
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(id: string) {
  return UUID.test(id)
}

function titleFrom(message: string) {
  const singleLine = message.replace(/\s+/g, " ").trim()
  return Array.from(singleLine).slice(0, TITLE_MAX_CHARS).join("")
}

export async function listConversations(): Promise<Conversation[]> {
  const { data, error } = await supabaseAdmin
    .from("coach_conversations")
    .select("id, title, updatedAt:updated_at")
    .eq("user_id", await dataUserId())
    .order("updated_at", { ascending: false })
    .limit(CONVERSATION_LIST_LIMIT)

  if (error) throw new Error(error.message)
  return data
}

export async function getConversation(id: string): Promise<Conversation | null> {
  if (!isUuid(id)) return null

  const { data, error } = await supabaseAdmin
    .from("coach_conversations")
    .select("id, title, updatedAt:updated_at")
    .eq("user_id", await dataUserId())
    .eq("id", id)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data
}

export async function getDemoConversation(): Promise<Conversation | null> {
  const { data, error } = await supabaseAdmin
    .from("coach_conversations")
    .select("id, title, updatedAt:updated_at")
    .eq("user_id", await dataUserId())
    .ilike("title", DEMO_CHAT_TITLE)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data
}

export async function createConversation(firstMessage: string): Promise<Conversation> {
  const { data, error } = await supabaseAdmin
    .from("coach_conversations")
    .insert({ user_id: await dataUserId(), title: titleFrom(firstMessage) })
    .select("id, title, updatedAt:updated_at")
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function deleteConversation(id: string) {
  const { error } = await supabaseAdmin
    .from("coach_conversations")
    .delete()
    .eq("user_id", await dataUserId())
    .eq("id", id)

  if (error) throw new Error(error.message)
}

export async function getMessages(conversationId: string, limit: number): Promise<ChatMessage[]> {
  const [{ data, error }, actionsByMessage] = await Promise.all([
    supabaseAdmin
      .from("coach_messages")
      .select("id, role, content, components")
      .eq("user_id", await dataUserId())
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(limit),
    getActionsByMessage(conversationId),
  ])

  if (error) throw new Error(error.message)
  return (data as Omit<ChatMessage, "actions">[])
    .map((message) => ({ ...message, actions: actionsByMessage.get(message.id) ?? [] }))
    .reverse()
}

export async function saveMessage(
  conversationId: string,
  role: ChatMessage["role"],
  content: string,
  components: CoachComponent[] = [],
  id: string = crypto.randomUUID(),
) {
  const userId = await dataUserId()

  const { error } = await supabaseAdmin
    .from("coach_messages")
    .insert({ id, user_id: userId, conversation_id: conversationId, role, content, components })

  if (error) throw new Error(error.message)

  const { error: touchError } = await supabaseAdmin
    .from("coach_conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("id", conversationId)

  if (touchError) console.error("Couldn't update the chat's last activity:", touchError.message)
}
