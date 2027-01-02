import { asUser, getViewer, requireWriter } from "@/lib/auth"
import type { ReplyIds } from "@/lib/chat/actionStore"
import { hasApiKey, streamReply } from "@/lib/chat/claude"
import type { ChatEvent } from "@/lib/chat/events"
import {
  createConversation,
  deleteConversation,
  getConversation,
  getDemoConversation,
  getMessages,
  isUuid,
  listConversations,
  saveMessage,
} from "@/lib/chat/store"
import { CUT_OFF_REPLY, type ChatMessage, type Conversation } from "@/lib/chat/types"
import type { CoachComponent } from "@/lib/coach/components"
import { COACH_DAILY_USER_CAP, takeCoachTurn } from "@/lib/coach/store"
import { getProfile } from "@/lib/profile"

export const maxDuration = 300

const MESSAGE_MAX_CHARS = 4000
const CLAUDE_HISTORY_LIMIT = 30
const SCREEN_HISTORY_LIMIT = 200
const CHAT_NOT_FOUND = "That chat no longer exists. Start a new one."

function refuse(status: number, error: string) {
  return Response.json({ error }, { status })
}

export async function GET(request: Request) {
  const viewer = await getViewer()
  if (!viewer) return refuse(401, "Sign in to do that.")

  const conversationId = new URL(request.url).searchParams.get("conversation")

  return asUser(viewer.userId, async () => {
    try {
      if (viewer.kind === "demo") {
        return conversationId === null ? await loadDemo() : refuse(404, CHAT_NOT_FOUND)
      }
      return conversationId === null ? await loadStart() : await loadConversation(conversationId)
    } catch (error) {
      console.error("Loading the chat failed:", error)
      return refuse(500, "Couldn't load your chat. Try again.")
    }
  })
}

async function loadStart() {
  const [profile, conversations] = await Promise.all([getProfile(), listConversations()])
  return Response.json({
    readOnly: false,
    firstName: profile?.firstName ?? null,
    conversations,
    messages: [],
  })
}

async function loadDemo() {
  const conversation = await getDemoConversation()
  return Response.json({
    readOnly: true,
    firstName: null,
    conversations: [],
    messages: conversation ? await getMessages(conversation.id, SCREEN_HISTORY_LIMIT) : [],
  })
}

async function loadConversation(id: string) {
  if (!(await getConversation(id))) return refuse(404, CHAT_NOT_FOUND)
  return Response.json({ messages: await getMessages(id, SCREEN_HISTORY_LIMIT) })
}

export async function DELETE(request: Request) {
  const writer = await requireWriter()
  if (!writer.ok) return refuse(403, writer.error)

  const conversationId = new URL(request.url).searchParams.get("conversation")
  if (!conversationId || !isUuid(conversationId)) return refuse(400, "Which chat?")

  return asUser(writer.userId, async () => {
    try {
      await deleteConversation(conversationId)
      return Response.json({ ok: true })
    } catch (error) {
      console.error("Deleting the chat failed:", error)
      return refuse(500, "Couldn't delete that chat. Try again.")
    }
  })
}

export async function POST(request: Request) {
  const writer = await requireWriter()
  if (!writer.ok) return refuse(403, writer.error)

  return asUser(writer.userId, () => reply(request, writer.isOwner))
}

async function reply(request: Request, isOwner: boolean) {
  const body = await request.json().catch(() => null)
  const message = typeof body?.message === "string" ? body.message.trim() : ""
  if (!message) return refuse(400, "Say something first.")
  if (message.length > MESSAGE_MAX_CHARS) {
    return refuse(400, `That message is too long. Keep it to ${MESSAGE_MAX_CHARS} characters or fewer.`)
  }

  if (!hasApiKey()) return refuse(500, "The API key is missing. Add ANTHROPIC_API_KEY to .env.local.")

  let conversation: Conversation | null = null
  let history: ChatMessage[] = []

  if (body.conversationId) {
    try {
      conversation = await getConversation(String(body.conversationId))
      if (!conversation) return refuse(404, CHAT_NOT_FOUND)
      history = await getMessages(conversation.id, CLAUDE_HISTORY_LIMIT)
    } catch (error) {
      console.error("Loading the chat failed:", error)
      return refuse(500, "Couldn't load your chat. Try again.")
    }
  }

  if (!isOwner) {
    const refusal = await takeDailyTurn()
    if (refusal) return refusal
  }

  try {
    conversation ??= await createConversation(message)
    await saveMessage(conversation.id, "user", message)
  } catch (error) {
    console.error("Saving the message failed:", error)
    return refuse(500, "Couldn't save your message. Try again.")
  }

  return new Response(streamAndSave(conversation, history, message, request.signal), {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}

async function takeDailyTurn() {
  try {
    const turn = await takeCoachTurn()
    if (turn === "user") {
      return refuse(429, `That's the ${COACH_DAILY_USER_CAP} messages for today. Try again tomorrow.`)
    }
    if (turn === "total") {
      return refuse(429, "The coach is at its limit for today. Try again tomorrow.")
    }
    return null
  } catch (error) {
    console.error("Daily limit check failed:", error)
    return refuse(500, "Couldn't check your daily limit. Try again.")
  }
}

function streamAndSave(
  conversation: Conversation,
  history: ChatMessage[],
  message: string,
  signal: AbortSignal,
) {
  const encoder = new TextEncoder()
  const replyIds = { conversationId: conversation.id, messageId: crypto.randomUUID() }

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let replyText = ""
      let hasProposal = false
      const components: CoachComponent[] = []

      function send(event: ChatEvent) {
        if (!signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"))
      }

      try {
        send({ type: "conversation", id: conversation.id, title: conversation.title })

        for await (const event of streamReply(history, message, replyIds, signal)) {
          if (signal.aborted) break
          if (event.type === "text") replyText += event.delta
          if (event.type === "component") components.push(event.component)
          if (event.type === "proposal") hasProposal = true
          send(event)
        }
      } finally {
        const text = replyText.trim()
        const hasReply = text !== "" || components.length > 0 || hasProposal
        const saved = !hasReply || (await saveReply(replyIds, text || CUT_OFF_REPLY, components))
        if (!saved) send({ type: "error", message: "This reply couldn't be saved to your history." })
      }

      if (!signal.aborted) controller.close()
    },
  })
}

async function saveReply(replyIds: ReplyIds, text: string, components: CoachComponent[]) {
  try {
    await saveMessage(replyIds.conversationId, "assistant", text, components, replyIds.messageId)
    return true
  } catch (error) {
    console.error("Saving the reply failed:", error)
    return false
  }
}
