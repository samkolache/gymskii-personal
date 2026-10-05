"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowUp, Diamond, History, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ChatMessage, CoachContext, ConversationSummary } from "@/lib/coach/store"
import type { CoachEvent } from "@/lib/coach/events"
import { CoachComponentView } from "@/components/registry-ui"

type CoachChatProps = {
  // The heading, supplied by the host so a dialog can pass its own Title.
  title: ReactNode
  // Rendered after "New chat" — the dialog's close button.
  actions?: ReactNode
  className?: string
}

const STARTERS = [
  { label: "Progress", prompt: "How's my progress this month?" },
  { label: "Next session", prompt: "What should I focus on next session?" },
  { label: "Goals", prompt: "Am I on track for my goals?" },
  { label: "Nutrition", prompt: "How much protein should I eat?" },
]

// What the coach is doing while no text is arriving.
const TOOL_LABELS: Record<string, string> = {
  update_memory: "Saving to memory…",
  get_health_days: "Checking your Fitbit data…",
  show_plan: "Writing your plan…",
}
const LOOKUP_LABEL = "Checking your training log…"

const EYEBROW = "font-mono text-dash-eyebrow font-medium uppercase"

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

// The line under the title: what the coach has to work with.
function statusFor(context: CoachContext) {
  const sessions = `${context.sessionCount} ${context.sessionCount === 1 ? "session" : "sessions"}`
  return `Reading ${sessions}${context.hasGoals ? " · goals" : ""}`
}

// The coach's purple tile: large in the header, small beside each reply.
function CoachMark({ small }: { small?: boolean }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center bg-grad-ai text-ai-purple-foreground",
        small ? "size-6 rounded-lg" : "size-9 rounded-xl shadow-elev-2",
      )}
    >
      <Diamond size={small ? 10 : 14} fill="currentColor" aria-hidden="true" />
    </span>
  )
}

export function CoachChat({ title, actions, className }: CoachChatProps) {
  // null while the conversation loads.
  const [messages, setMessages] = useState<ChatMessage[] | null>(null)
  // null for a chat that hasn't sent its first message yet.
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [context, setContext] = useState<CoachContext | null>(null)
  const [view, setView] = useState<"chat" | "history">("chat")
  // The conversation whose delete button is waiting for a second click.
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)
  // The demo: one conversation to read, nothing to send.
  const [readOnly, setReadOnly] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  // null when idle; otherwise what to show under the reply in progress.
  const [activity, setActivity] = useState<string | null>(null)
  // The reply being streamed, kept as the pieces it arrived in so each one
  // can fade in. Left in place once the reply ends, so the last piece
  // finishes its fade rather than snapping.
  const [stream, setStream] = useState<{ id: string; chunks: string[] } | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  const busy = activity !== null
  // While busy the last message is the reply; before its first card or text
  // arrives the activity line stands in for it.
  const lastMessage = messages?.at(-1)
  const replyStarted = Boolean(lastMessage?.content || lastMessage?.components.length)

  useEffect(() => {
    let cancelled = false

    fetch("/api/coach")
      .then(async (res) => {
        if (cancelled) return
        if (res.status === 401) return setLocked(true)
        const data = await res.json()
        if (cancelled) return
        if (!res.ok) throw new Error(data.error)
        setReadOnly(data.readOnly === true)
        setContext(data.context)
        setConversations(data.conversations)
        setConversationId(data.conversationId)
        setMessages(data.messages)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setMessages([])
        setError(e instanceof Error && e.message ? e.message : "Could not load the conversation.")
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [messages, activity, view])

  async function send(text: string) {
    const content = text.trim()
    if (!content || busy || !messages) return

    const replyId = crypto.randomUUID()
    setDraft("")
    setError(null)
    setActivity("Thinking…")
    setStream({ id: replyId, chunks: [] })
    setMessages((prev) => [
      ...(prev ?? []),
      { id: crypto.randomUUID(), role: "user", content, components: [] },
      { id: replyId, role: "assistant", content: "", components: [] },
    ])
    // An existing conversation moves to the top of the history list.
    setConversations((prev) => {
      const current = prev.find((c) => c.id === conversationId)
      if (!current) return prev
      return [
        { ...current, updatedAt: new Date().toISOString() },
        ...prev.filter((c) => c !== current),
      ]
    })

    const append = (delta: string) => {
      setMessages((prev) =>
        (prev ?? []).map((m) => (m.id === replyId ? { ...m, content: m.content + delta } : m)),
      )
      setStream((prev) => (prev?.id === replyId ? { ...prev, chunks: [...prev.chunks, delta] } : prev))
    }

    const handle = (event: CoachEvent) => {
      if (event.type === "text") {
        setActivity("")
        append(event.delta)
      } else if (event.type === "component") {
        setMessages((prev) =>
          (prev ?? []).map((m) =>
            m.id === replyId ? { ...m, components: [...m.components, event.component] } : m,
          ),
        )
      } else if (event.type === "tool") {
        setActivity(TOOL_LABELS[event.name] ?? LOOKUP_LABEL)
      } else if (event.type === "conversation") {
        setConversationId(event.id)
        setConversations((prev) => [
          { id: event.id, title: event.title, updatedAt: new Date().toISOString() },
          ...prev,
        ])
      } else {
        setError(event.message)
      }
    }

    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content, conversationId }),
      })

      if (res.status === 401) setLocked(true)
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error ?? "The coach didn't respond.")
      }

      // Newline-delimited JSON; a chunk can end mid-line, so the tail waits
      // for the next one.
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ""

      for (;;) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""
        for (const line of lines) if (line) handle(JSON.parse(line) as CoachEvent)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "The coach didn't respond.")
    } finally {
      setActivity(null)
      // Drop the placeholder if nothing was ever written into it.
      setMessages((prev) =>
        (prev ?? []).filter((m) => m.id !== replyId || m.content || m.components.length > 0),
      )
    }
  }

  // Past chats stay in history; this only clears the screen.
  function newChat() {
    if (busy) return
    setError(null)
    setConfirmingId(null)
    setConversationId(null)
    setMessages([])
    setView("chat")
  }

  function toggleHistory() {
    setError(null)
    setConfirmingId(null)
    setView((v) => (v === "history" ? "chat" : "history"))
  }

  async function openConversation(id: string) {
    if (busy) return
    setError(null)
    setConfirmingId(null)
    if (id === conversationId) return setView("chat")

    try {
      const res = await fetch(`/api/coach?conversation=${id}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setMessages(data.messages)
      setConversationId(id)
      setView("chat")
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Could not open that chat.")
    }
  }

  async function removeConversation(id: string) {
    setError(null)
    setConfirmingId(null)

    const res = await fetch(`/api/coach?conversation=${id}`, { method: "DELETE" }).catch(() => null)
    if (!res?.ok) return setError("Could not delete that chat.")

    setConversations((prev) => prev.filter((c) => c.id !== id))
    if (id === conversationId) {
      setConversationId(null)
      setMessages([])
    }
  }

  const ready = !locked && messages !== null

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <header className="spotlight-ai flex items-center gap-3 border-b border-divider px-5 py-4">
        <CoachMark />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {title}
          <p className="flex items-center gap-1.5 text-dash-caption text-muted-foreground">
            <span
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                context ? "bg-success" : "bg-text-tertiary",
              )}
              aria-hidden="true"
            />
            <span className="truncate">
              {locked
                ? "Signed out"
                : readOnly
                  ? "Read-only demo"
                  : context
                    ? statusFor(context)
                    : "Connecting…"}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-1">
          {ready && !readOnly && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full text-muted-foreground"
                aria-label="Chat history"
                aria-pressed={view === "history"}
                disabled={busy}
                onClick={toggleHistory}
              >
                <History aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                className="text-muted-foreground"
                disabled={busy}
                onClick={newChat}
              >
                New chat
              </Button>
            </>
          )}
          {actions}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">
        {locked ? (
          <p className="text-caption text-muted-foreground">
            You&apos;re signed out.{" "}
            <Link href="/login" className="text-primary underline underline-offset-4">
              Sign in
            </Link>{" "}
            to chat.
          </p>
        ) : !messages ? (
          <p className="text-caption text-muted-foreground">Loading…</p>
        ) : view === "history" ? (
          <div className="flex flex-col gap-3">
            <p className={cn(EYEBROW, "text-text-tertiary")}>Previous chats</p>
            {conversations.length === 0 ? (
              <p className="text-caption text-muted-foreground">
                No chats yet. Once you ask something, it shows up here.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {conversations.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center gap-1 rounded-xl border border-border bg-bg-1 pr-2 shadow-elev-1 transition-colors hover:bg-bg-2"
                  >
                    <button
                      type="button"
                      onClick={() => openConversation(c.id)}
                      className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span className="truncate text-caption font-medium">{c.title}</span>
                      <span className="text-dash-caption text-text-tertiary">
                        {dateFormat.format(new Date(c.updatedAt))}
                        {c.id === conversationId && " · Current"}
                      </span>
                    </button>
                    {confirmingId === c.id ? (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => removeConversation(c.id)}
                      >
                        Delete
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="rounded-full text-text-tertiary"
                        aria-label={`Delete chat: ${c.title}`}
                        onClick={() => setConfirmingId(c.id)}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : readOnly && messages.length === 0 ? (
          <p className="text-caption text-muted-foreground">
            Sign in with Google to chat with a coach that reads your own training.
          </p>
        ) : messages.length === 0 ? (
          // mt-auto rather than justify-end, so it still scrolls when short.
          <div className="mt-auto flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <p className={cn(EYEBROW, "text-ai-purple")}>
                {greeting()}
                {context?.firstName && `, ${context.firstName}`}
              </p>
              <h3 className="text-dash-h2 text-balance">
                What do you want to know about your training?
              </h3>
              <p className="text-caption text-muted-foreground">
                I read your workouts, food, sleep and steps, and remember what you tell me.
              </p>
            </div>
            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {STARTERS.map((starter) => (
                <li key={starter.label} className="flex">
                  <button
                    type="button"
                    onClick={() => send(starter.prompt)}
                    className="flex flex-1 flex-col gap-1.5 rounded-xl border border-border bg-bg-1 px-4 py-3.5 text-left shadow-elev-1 transition-colors outline-none hover:border-ai-purple hover:bg-bg-2 focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className={cn(EYEBROW, "text-text-tertiary")}>{starter.label}</span>
                    <span className="text-caption font-medium">{starter.prompt}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          messages.map((m) =>
            m.role === "user" ? (
              <p
                key={m.id}
                className="max-w-[85%] self-end rounded-2xl border border-border bg-bg-2 px-4 py-2.5 text-caption whitespace-pre-wrap"
              >
                {m.content}
              </p>
            ) : (
              (m.content || m.components.length > 0) && (
                <div key={m.id} className="flex items-start gap-3">
                  <CoachMark small />
                  <div className="flex min-w-0 flex-1 flex-col gap-3">
                    {m.components.map((component, i) => (
                      <div key={i} className="animate-in fade-in-0 duration-500">
                        <CoachComponentView component={component} />
                      </div>
                    ))}
                    {m.content && (
                      <p className="pt-0.5 text-caption whitespace-pre-wrap">
                        {m.id === stream?.id
                          ? stream.chunks.map((chunk, i) => (
                              <span key={i} className="animate-in fade-in-0 duration-700">
                                {chunk}
                              </span>
                            ))
                          : m.content}
                      </p>
                    )}
                  </div>
                </div>
              )
            ),
          )
        )}

        {activity && view === "chat" && (
          <div className="flex items-center gap-3">
            {/* Lines up under the reply once that has its own mark. */}
            {replyStarted ? <span className="w-6 shrink-0" /> : <CoachMark small />}
            <p role="status" className="animate-pulse text-caption text-ai-purple">
              {activity}
            </p>
          </div>
        )}
        {error && <p className="text-caption text-danger">{error}</p>}
        <div ref={endRef} />
      </div>

      {readOnly && (
        <p className="border-t border-divider bg-bg-chrome/50 px-5 py-4 text-caption text-muted-foreground">
          This is a real conversation from the live dashboard, shown read-only.{" "}
          <Link href="/login" className="text-primary underline underline-offset-4">
            Sign in
          </Link>{" "}
          to chat with your own coach.
        </p>
      )}

      {!locked && !readOnly && (
        <div className="flex flex-col gap-2.5 border-t border-divider bg-bg-chrome/50 px-5 pt-4 pb-3.5">
          <form
            className="flex items-end gap-2 rounded-2xl border border-border bg-bg-chrome p-1.5 pl-4 transition-colors focus-within:border-border-strong"
            onSubmit={(e) => {
              e.preventDefault()
              if (view === "history") setView("chat")
              send(draft)
            }}
          >
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  e.currentTarget.form?.requestSubmit()
                }
              }}
              rows={1}
              maxLength={4000}
              placeholder="Ask about PRs, volume, what to train next…"
              aria-label="Message your coach"
              className="max-h-32 min-h-8 flex-1 resize-none bg-transparent py-1 text-paragraph outline-none field-sizing-content placeholder:text-text-tertiary"
            />
            <Button
              type="submit"
              size="icon"
              className="rounded-xl"
              aria-label="Send"
              disabled={busy || !messages || !draft.trim()}
            >
              <ArrowUp aria-hidden="true" />
            </Button>
          </form>
          <div className="flex items-center justify-between gap-3 text-dash-caption text-text-tertiary">
            <p>Coach can make mistakes. Check numbers in your log.</p>
            <p className="hidden shrink-0 font-mono sm:block" aria-hidden="true">
              ↵ send · ⇧↵ newline
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
