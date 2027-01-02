"use client"

import { useOptimistic, useRef, useState, type FormEvent, type MouseEvent } from "react"
import { flushSync } from "react-dom"
import Link from "next/link"
import { ArrowLeft, ArrowUp, History, Square, SquarePen, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { describeAction } from "./actionStatus"
import { getAnnouncement, type ChatAction } from "./announcement"
import { ChatHistory } from "./ChatHistory"
import { ChatSuggestion } from "./ChatSuggestion"
import { ChatThread } from "./ChatThread"
import { useKeyboardInset } from "./useKeyboardInset"
import type {
  ActionDecision,
  ChatHistoryState,
  ChatMessage,
  ChatStatus,
  DecideActionResult,
  DecisionProgress,
  DeleteChatResult,
} from "./types"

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
  onDecideAction: (id: string, decision: ActionDecision) => Promise<DecideActionResult>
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
  onDecideAction,
  onClose,
  className,
}: CoachChatProps) {
  const [draft, setDraft] = useState("")
  const [view, setView] = useState<"chat" | "history">("chat")
  const [lastAction, setLastAction] = useState<ChatAction | null>(null)
  const [decision, setDecision] = useState<DecisionProgress | null>(null)
  const [deleting, setDeleting] = useOptimistic(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const threadRef = useRef<HTMLDivElement>(null)
  const chatRef = useRef<HTMLDivElement>(null)
  const keyboardInset = useKeyboardInset(chatRef)

  const text = draft.trim()
  const replying = status === "sending" || status === "streaming"
  const busy = replying || status === "loading" || decision?.saving === true
  const canSend = text !== "" && !busy
  const showingHistory = view === "history"
  const isEmpty = messages.length === 0 && status !== "loading" && !error

  function showView(next: "chat" | "history") {
    flushSync(() => setView(next))
    headingRef.current?.focus()
  }

  function showHistory() {
    setLastAction("history")
    onLoadHistory()
    showView("history")
  }

  function backToChat() {
    setLastAction(null)
    showView("chat")
  }

  function openChat(id: string) {
    setLastAction("open")
    setDecision(null)
    onOpenChat(id)
    showView("chat")
  }

  function startNewChat() {
    setLastAction("new")
    onNewChat()
    showView("chat")
  }

  async function deleteChat(id: string) {
    setDeleting(true)
    setLastAction(null)
    const result = await onDeleteChat(id)
    if (result.ok) setLastAction("delete")
    if (result.ok && id === conversationId) showView("chat")
    return result
  }

  async function decideAction(id: string, choice: ActionDecision) {
    setLastAction("decide")
    setDecision({ id, saving: true, message: choice === "confirm" ? "Saving…" : "Cancelling…" })
    const result = await onDecideAction(id, choice)
    const message = result.ok ? describeAction(result.action) : result.error
    setDecision({ id, saving: false, message })
  }

  async function sendText(message: string) {
    setLastAction("send")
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

  function handleStop(event: MouseEvent) {
    event.preventDefault()
    setLastAction("stop")
    onStop()
  }

  function sendSuggestion(suggestion: string) {
    threadRef.current?.focus()
    sendText(suggestion)
  }

  function retryHistory() {
    setLastAction("history")
    headingRef.current?.focus()
    onLoadHistory()
  }

  return (
    <div
      ref={chatRef}
      style={{ paddingBottom: keyboardInset }}
      className={cn(
        "relative flex min-h-0 flex-col bg-bg-0 motion-reduce:**:animate-none motion-reduce:**:transition-none",
        className,
      )}
    >
      <header
        className={cn(
          "flex items-center justify-between border-b border-divider py-3 pr-3",
          showingHistory ? "pl-3" : "pl-5",
        )}
      >
        <div className="flex items-center gap-1">
          {showingHistory && (
            <Button variant="ghost" className={iconButtonClass} aria-label="Back to chat" disabled={deleting} onClick={backToChat}>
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
            onRetry={retryHistory}
            onNewChat={startNewChat}
          />
        </div>
      ) : (
        <>
          <ChatThread
            threadRef={threadRef}
            messages={messages}
            replying={replying}
            activity={activity}
            error={error}
            needsSignIn={needsSignIn}
            busy={busy}
            decision={decision}
            onDecideAction={readOnly ? undefined : decideAction}
          >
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
                    <ChatSuggestion key={suggestion} text={suggestion} onSelect={sendSuggestion} disabled={busy} />
                  ))}
                </div>
              </div>
            )}
          </ChatThread>

          {readOnly ? (
            <p className="border-t border-divider p-5 text-caption text-muted-foreground">
              {messages.length > 0 && "This is a real conversation, shown read-only. "}
              <Link href="/login" className="text-primary-text underline underline-offset-4">
                Sign in
              </Link>{" "}
              to chat with your own coach.
            </p>
          ) : (
            <div className="flex flex-col gap-2 px-3 pb-3">
              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 rounded-2xl border border-border-strong bg-bg-1 p-1 pl-4 transition-colors has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring"
              >
                <Input
                  ref={inputRef}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Ask your coach"
                  aria-label="Message your coach"
                  autoComplete="off"
                  className="h-11 flex-1 border-0 bg-transparent px-0 text-paragraph md:text-paragraph"
                />
                <Button
                  type={replying ? "button" : "submit"}
                  className="size-11 rounded-full data-disabled:opacity-50 data-disabled:shadow-none"
                  aria-label={replying ? "Stop" : "Send"}
                  disabled={!replying && !canSend}
                  focusableWhenDisabled
                  onClick={replying ? handleStop : undefined}
                >
                  {replying ? (
                    <Square fill="currentColor" aria-hidden="true" />
                  ) : (
                    <ArrowUp aria-hidden="true" />
                  )}
                </Button>
              </form>
              <p className="text-center text-small text-muted-foreground">
                Coach can make mistakes. Check numbers in your log.
              </p>
            </div>
          )}
        </>
      )}

      <p role="status" className="sr-only">
        {getAnnouncement({
          lastAction,
          lastMessage: messages.at(-1),
          status,
          activity,
          history,
          deleting,
          decision,
        })}
      </p>
    </div>
  )
}
