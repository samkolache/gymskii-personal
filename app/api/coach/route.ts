import Anthropic from "@anthropic-ai/sdk"
import { asUser, getViewer, requireWriter } from "@/lib/auth"
import { anthropic, buildSystem, COACH_MODEL } from "@/lib/coach/client"
import { COACH_TOOLS, PLAN_TOOL, runTool, showPlan } from "@/lib/coach/tools"
import type { CoachEvent } from "@/lib/coach/events"
import { cardsNote, pickCards } from "@/lib/coach/cards"
import type { CoachComponent } from "@/lib/coach/components"
import {
  appendMessage,
  COACH_DAILY_USER_CAP,
  conversationExists,
  createConversation,
  deleteConversation,
  getCoachContext,
  getDemoConversation,
  getMessages,
  listConversations,
  takeCoachTurn,
  titleFrom,
  type ConversationSummary,
} from "@/lib/coach/store"

// The coach chat. Signed-in users only: unlike the rest of the app's reads,
// this one spends API credit and exposes a private conversation. The demo gets
// one conversation of the owner's choosing, read-only.

// A reply can take several model calls when the coach looks things up, and a
// function stopped mid-reply never saves it.
export const maxDuration = 300

// How much of the conversation is replayed to the model each turn. Anything
// older that matters is expected to be in the coach's memory by then.
const HISTORY_LIMIT = 30
const MESSAGE_MAX_CHARS = 4000
// Model calls per reply — a stop against a tool loop that never settles.
const MAX_TURNS = 6

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// GET /api/coach — everything the chat needs to open: the list of past
// conversations and what the coach is reading. It opens on a new chat; past
// ones are reached from the history list.
// GET /api/coach?conversation=<id> — one conversation's messages.
export async function GET(request: Request) {
  const viewer = await getViewer()
  if (!viewer) return Response.json({ error: "Sign in to do that." }, { status: 401 })

  const id = new URL(request.url).searchParams.get("conversation")

  try {
    // The demo sees one conversation and nothing else — no history list, and
    // no opening another by id.
    if (viewer.kind === "demo") {
      const [context, shown] = await Promise.all([getCoachContext(), getDemoConversation()])

      return Response.json({
        readOnly: true,
        context,
        conversations: [],
        conversationId: shown?.id ?? null,
        messages: shown ? await getMessages(shown.id, HISTORY_LIMIT) : [],
      })
    }

    if (id !== null) {
      if (!UUID.test(id) || !(await conversationExists(id))) {
        return Response.json({ error: "That chat no longer exists." }, { status: 404 })
      }
      return Response.json({ messages: await getMessages(id, HISTORY_LIMIT) })
    }

    const [context, conversations] = await Promise.all([getCoachContext(), listConversations()])

    return Response.json({
      context,
      conversations,
      conversationId: null,
      messages: [],
    })
  } catch (error) {
    return Response.json({ error: describe(error) }, { status: 500 })
  }
}

// DELETE /api/coach?conversation=<id> — delete one conversation. Memory is kept.
export async function DELETE(request: Request) {
  const writer = await requireWriter()
  if (!writer.ok) return Response.json({ error: writer.error }, { status: 403 })

  const id = new URL(request.url).searchParams.get("conversation")
  if (!id || !UUID.test(id)) {
    return Response.json({ error: "Which chat?" }, { status: 400 })
  }

  try {
    await deleteConversation(id)
    return Response.json({ ok: true })
  } catch (error) {
    return Response.json({ error: describe(error) }, { status: 500 })
  }
}

// POST /api/coach { message, conversationId? } — streams the reply as
// newline-delimited CoachEvents. Without a conversationId the message starts a
// new conversation, announced in the first event.
export async function POST(request: Request) {
  const writer = await requireWriter()
  if (!writer.ok) return Response.json({ error: writer.error }, { status: 403 })

  // The reply streams after this returns, so the user is pinned for the whole
  // of it rather than read from the cookies each time.
  return asUser(writer.userId, () => reply(request, writer.isOwner))
}

async function reply(request: Request, isOwner: boolean) {
  const body = await request.json().catch(() => null)
  const text = typeof body?.message === "string" ? body.message.trim() : ""
  if (!text) return Response.json({ error: "Say something first." }, { status: 400 })
  if (text.length > MESSAGE_MAX_CHARS) {
    return Response.json({ error: "That message is too long." }, { status: 400 })
  }

  const requestedId = typeof body?.conversationId === "string" ? body.conversationId : null
  if (requestedId !== null && !UUID.test(requestedId)) {
    return Response.json({ error: "That chat no longer exists." }, { status: 404 })
  }

  let system: Anthropic.TextBlockParam[]
  let messages: Anthropic.MessageParam[]
  // The cards above the reply: the router's, then a plan if the coach writes one.
  let components: CoachComponent[]
  let conversationId: string
  // Set when this message started the conversation.
  let created: ConversationSummary | null = null
  try {
    anthropic() // fail before anything is stored if the key is missing

    if (requestedId !== null && !(await conversationExists(requestedId))) {
      return Response.json({ error: "That chat no longer exists." }, { status: 404 })
    }

    // Last of the checks, so only a message that will reach the model is
    // counted, and before anything that costs.
    if (!isOwner) {
      const turn = await takeCoachTurn()
      if (turn !== "ok") {
        return Response.json(
          {
            error:
              turn === "user"
                ? `That's the ${COACH_DAILY_USER_CAP} messages for today. Try again tomorrow.`
                : "The coach is at its limit for today. Try again tomorrow.",
          },
          { status: 429 },
        )
      }
    }

    const history = requestedId === null ? [] : await getMessages(requestedId, HISTORY_LIMIT)
    const [builtSystem, picked] = await Promise.all([
      buildSystem(),
      pickCards(text, history, request.signal),
    ])
    components = picked.cards.map((card) => card.component)
    // After the cached blocks, so the cards don't cost the cache.
    const note = cardsNote(picked)
    system = note ? [...builtSystem, { type: "text", text: note }] : builtSystem

    // The window can open on a reply whose question fell outside it; the API
    // needs the first message to be the user's.
    const firstUser = history.findIndex((m) => m.role === "user")
    messages = [
      ...(firstUser < 0 ? [] : history.slice(firstUser)).map((m) => ({
        role: m.role,
        content: m.content,
      })),
      { role: "user" as const, content: text },
    ]

    if (requestedId === null) created = await createConversation(titleFrom(text))
    conversationId = requestedId ?? created!.id

    await appendMessage(conversationId, "user", text)
  } catch (error) {
    return Response.json({ error: describe(error) }, { status: 500 })
  }

  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: CoachEvent) => {
        // Throws once the client has gone away; the reply is still saved below.
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
        } catch {}
      }

      if (created) send({ type: "conversation", id: created.id, title: created.title })
      for (const component of components) send({ type: "component", component })

      let reply = ""

      try {
        for (let turn = 0; turn < MAX_TURNS; turn++) {
          const run = anthropic().messages.stream(
            {
              model: COACH_MODEL,
              max_tokens: 16000,
              output_config: { effort: "medium" },
              system,
              tools: COACH_TOOLS,
              messages,
            },
            { signal: request.signal },
          )

          let started = false
          run.on("text", (delta) => {
            // Text either side of a lookup reads as separate paragraphs.
            if (!started && reply) delta = `\n\n${delta}`
            started = true
            reply += delta
            send({ type: "text", delta })
          })

          const message = await run.finalMessage()

          if (message.stop_reason === "refusal") {
            if (!reply) send({ type: "error", message: "The coach can't help with that one." })
            break
          }

          const calls = message.content.filter(
            (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
          )
          // Also covers max_tokens, where a tool input may be cut short.
          if (message.stop_reason !== "tool_use" || calls.length === 0) break

          for (const call of calls) send({ type: "tool", name: call.name })

          messages.push({ role: "assistant", content: message.content })
          messages.push({
            role: "user",
            content: await Promise.all(
              calls.map(async (call) => {
                if (call.name !== PLAN_TOOL) return runTool(call)

                const { component, result } = await showPlan(call)
                if (component) {
                  components.push(component)
                  send({ type: "component", component })
                }
                return result
              }),
            ),
          })
        }
      } catch (error) {
        if (!(error instanceof Anthropic.APIUserAbortError)) {
          send({ type: "error", message: describe(error) })
        }
      } finally {
        if (reply.trim()) {
          await appendMessage(conversationId, "assistant", reply.trim(), components).catch(() => {})
        }
        try {
          controller.close()
        } catch {}
      }
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}

function describe(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) {
    return "The Anthropic API key was rejected. Check ANTHROPIC_API_KEY."
  }
  if (error instanceof Anthropic.RateLimitError) {
    return "The coach is being rate limited. Try again in a moment."
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return "Couldn't reach the coach. Check your connection and try again."
  }
  if (error instanceof Anthropic.APIError) {
    return `The coach hit an error (${error.status ?? "unknown"}). Try again.`
  }
  return error instanceof Error ? error.message : "Something went wrong."
}
