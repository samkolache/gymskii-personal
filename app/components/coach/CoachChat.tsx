"use client"

import { useEffect, useOptimistic, useRef, useState, type FormEvent } from "react"
import { flushSync } from "react-dom"
import Link from "next/link"
import { ArrowLeft, ArrowUp, History, Square, SquarePen, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CoachComponentView } from "@/components/registry-ui"
import { cn } from "@/lib/utils"
import { ChatBubble } from "./ChatBubble"
import { ChatHistory } from "./ChatHistory"
import { ChatSuggestion } from "./ChatSuggestion"
import type { ChatHistoryState, ChatMessage, ChatStatus, DeleteChatResult } from "./types"

type CoachChatProps = {
  messages: ChatMessage[]
  conversationId: string | null
  status: ChatStatus
  activity?: string | null
  error?: string | null
  firstName?: string
  needsSignIn?: boolean
  readOnly?: boolean
  history: ChatHistoryState
  onSend: (text: string) => void | Promise<boolean>
  onStop: () => void
  onNewChat: () => void
  onLoadHistory: () => void
  onOpenChat: (id: string) => void
  onDeleteChat: (id: string) => Promise<DeleteChatResult>
  onClose: () => void
  className?: string
}

const SUGGESTIONS = [
  "How's my incline press going?",
  "What should I focus on next session?",
  "Am I on track for my goals?",
  "How much protein should I eat?",
]

const iconButtonClass = "size-11 rounded-full text-muted-foreground [&_svg]:size-5"

export function CoachChat({
  messages,
  conversationId,
  status,
  activity,
  error,
  needsSignIn = false,
  readOnly = false,
  firstName,
  history,
  onSend,
  onStop,
  onNewChat,
  onLoadHistory,
  onOpenChat,
  onDeleteChat,
  onClose,
  className,
}: CoachChatProps) {
  const [draft, setDraft] = useState("")
  const [view, setView] = useState<"chat" | "history">("chat")
  const [deleting, setDeleting] = useOptimistic(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const threadRef = useRef<HTMLDivElement>(null)

  const text = draft.trim()
  const replying = status === "sending" || status === "streaming"
  const busy = replying || status === "loading"
  const canSend = text !== "" && !busy
  const showingHistory = view === "history"
  const isEmpty = messages.length === 0 && status !== "loading" && !error

  useEffect(() => {
    const thread = threadRef.current
    if (messages.length > 0 && thread) thread.scrollTop = thread.scrollHeight
  }, [messages, activity, error, view])

  function showView(next: "chat" | "history") {
    flushSync(() => setView(next))
    headingRef.current?.focus()
  }

  function showHistory() {
    onLoadHistory()
    showView("history")
  }

  function openChat(id: string) {
    onOpenChat(id)
    showView("chat")
  }

  function startNewChat() {
    onNewChat()
    showView("chat")
  }

  async function deleteChat(id: string) {
    setDeleting(true)
    const result = await onDeleteChat(id)
    if (result.ok && id === conversationId) showView("chat")
    return result
  }

  async function sendText(message: string) {
    const sent = await onSend(message)
    if (sent === false) setDraft((current) => current || message)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canSend) return
    setDraft("")
    inputRef.current?.focus()
    sendText(text)
  }

  function handleStop() {
    onStop()
    inputRef.current?.focus()
  }

  return (
    <div className={cn("flex min-h-0 flex-col bg-bg-0", className)}>
      <header
        className={cn(
          "flex items-center justify-between border-b border-divider py-3 pr-3",
          showingHistory ? "pl-3" : "pl-5",
        )}
      >
        <div className="flex items-center gap-1">
          {showingHistory && (
            <Button variant="ghost" className={iconButtonClass} aria-label="Back to chat" disabled={deleting} onClick={() => showView("chat")}>
              <ArrowLeft aria-hidden="true" />
            </Button>
          )}
          <h2 ref={headingRef} tabIndex={-1} className="text-heading-sm outline-none">
            {showingHistory ? "Chats" : "AI Coach"}
          </h2>
        </div>
        <div className="flex gap-1 sm:gap-3">
          {!readOnly && (
            <>
              {!showingHistory && (
                <Button variant="ghost" className={iconButtonClass} aria-label="Chat history" disabled={busy} onClick={showHistory}>
                  <History aria-hidden="true" />
                </Button>
              )}
              <Button variant="ghost" className={iconButtonClass} aria-label="New chat" disabled={busy || deleting} onClick={startNewChat}>
                <SquarePen aria-hidden="true" />
              </Button>
            </>
          )}
          <Button variant="ghost" className={iconButtonClass} aria-label="Close chat" onClick={onClose}>
            <X aria-hidden="true" />
          </Button>
        </div>
      </header>

      {showingHistory ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <ChatHistory
            history={history}
            currentId={conversationId}
            deleting={deleting}
            headingRef={headingRef}
            onOpen={openChat}
            onDelete={deleteChat}
            onRetry={onLoadHistory}
            onNewChat={startNewChat}
          />
        </div>
      ) : (
        <>
          <div ref={threadRef} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
            {status === "loading" && <p className="text-caption text-muted-foreground">Loading…</p>}

            {isEmpty && !readOnly && (
              <div className="mt-auto flex flex-col gap-4">
                <h3 className="text-h1 text-balance">
                  {firstName ? `Hi ${firstName}` : "Hi"}, what are we working on?
                </h3>
                <p className="text-caption text-muted-foreground">
                  I can read your workouts, food, sleep and steps.
                </p>
                <div>
                  {SUGGESTIONS.map((suggestion) => (
                    <ChatSuggestion key={suggestion} text={suggestion} onSelect={sendText} disabled={busy} />
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, i) => (
              <ChatBubble
                key={message.id}
                role={message.role}
                content={message.content}
                isStreaming={replying && i === messages.length - 1}
                activity={activity}
              >
                {message.components.map((component, i) => (
                  <CoachComponentView key={i} component={component} />
                ))}
              </ChatBubble>
            ))}

            {error && (
              <p role="alert" className="rounded-xl border border-danger px-4 py-3 text-caption">
                {error}
                {needsSignIn && (
                  <>
                    {" "}
                    <Link href="/login" className="text-primary underline underline-offset-4">
                      Sign in
                    </Link>{" "}
                    to chat.
                  </>
                )}
              </p>
            )}
          </div>

          {readOnly ? (
            <p className="border-t border-divider p-5 text-caption text-muted-foreground">
              {messages.length > 0 && "This is a real conversation, shown read-only. "}
              <Link href="/login" className="text-primary underline underline-offset-4">
                Sign in
              </Link>{" "}
              to chat with your own coach.
            </p>
          ) : (
            <div className="flex flex-col gap-2 px-3 pb-3">
              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 rounded-2xl border border-border-strong bg-bg-1 p-1.5 pl-4 transition-colors focus-within:border-ring"
              >
                <Input
                  ref={inputRef}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Ask your coach"
                  aria-label="Message your coach"
                  autoComplete="off"
                  className="h-10 flex-1 border-0 bg-transparent px-0 text-paragraph md:text-paragraph"
                />
                {replying ? (
                  <Button key="stop" type="button" className="size-10 rounded-full" aria-label="Stop" onClick={handleStop}>
                    <Square fill="currentColor" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button key="send" type="submit" className="size-10 rounded-full" aria-label="Send" disabled={!canSend}>
                    <ArrowUp aria-hidden="true" />
                  </Button>
                )}
              </form>
              <p className="text-center text-small text-muted-foreground">
                Coach can make mistakes. Check numbers in your log.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
