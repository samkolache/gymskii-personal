"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { ArrowUp, History, SquarePen, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CoachComponentView } from "@/components/registry-ui"
import { cn } from "@/lib/utils"
import { ChatBubble } from "./ChatBubble"
import { ChatSuggestion } from "./ChatSuggestion"
import type { ChatMessage, ChatStatus } from "./types"

type CoachChatProps = {
  messages: ChatMessage[]
  status: ChatStatus
  error?: string | null
  firstName?: string
  onSend: (text: string) => void
  onNewChat: () => void
  onOpenHistory: () => void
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
  status,
  error,
  firstName,
  onSend,
  onNewChat,
  onOpenHistory,
  onClose,
  className,
}: CoachChatProps) {
  const [draft, setDraft] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const threadRef = useRef<HTMLDivElement>(null)

  const text = draft.trim()
  const busy = status !== "idle"
  const canSend = text !== "" && !busy
  const isEmpty = messages.length === 0 && status !== "loading" && !error

  useEffect(() => {
    const thread = threadRef.current
    if (messages.length > 0 && thread) thread.scrollTop = thread.scrollHeight
  }, [messages, error])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canSend) return
    onSend(text)
    setDraft("")
    inputRef.current?.focus()
  }

  return (
    <div className={cn("flex min-h-0 flex-col bg-bg-0", className)}>
      <header className="flex items-center justify-between border-b border-divider py-3 pr-3 pl-5">
        <h2 className="text-heading-sm">AI Coach</h2>
        <div className="flex gap-1 sm:gap-3">
          <Button variant="ghost" className={iconButtonClass} aria-label="Chat history" disabled={busy} onClick={onOpenHistory}>
            <History aria-hidden="true" />
          </Button>
          <Button variant="ghost" className={iconButtonClass} aria-label="New chat" disabled={busy} onClick={onNewChat}>
            <SquarePen aria-hidden="true" />
          </Button>
          <Button variant="ghost" className={iconButtonClass} aria-label="Close chat" onClick={onClose}>
            <X aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div ref={threadRef} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        {status === "loading" && <p className="text-caption text-muted-foreground">Loading…</p>}

        {isEmpty && (
          <div className="mt-auto flex flex-col gap-4">
            <h3 className="text-h1 text-balance">
              {firstName ? `Hi ${firstName}` : "Hi"}, what are we working on?
            </h3>
            <p className="text-caption text-muted-foreground">
              I can read your workouts, food, sleep and steps.
            </p>
            <div>
              {SUGGESTIONS.map((suggestion) => (
                <ChatSuggestion key={suggestion} text={suggestion} onSelect={onSend} disabled={busy} />
              ))}
            </div>
          </div>
        )}

        {messages.map((message, i) => (
          <ChatBubble
            key={message.id}
            role={message.role}
            content={message.content}
            isStreaming={status === "streaming" && i === messages.length - 1}
          >
            {message.components.map((component, i) => (
              <CoachComponentView key={i} component={component} />
            ))}
          </ChatBubble>
        ))}

        {error && (
          <p role="alert" className="rounded-xl border border-danger px-4 py-3 text-caption">
            {error}
          </p>
        )}
      </div>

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
          <Button type="submit" className="size-10 rounded-full" aria-label="Send" disabled={!canSend}>
            <ArrowUp aria-hidden="true" />
          </Button>
        </form>
        <p className="text-center text-small text-muted-foreground">
          Coach can make mistakes. Check numbers in your log.
        </p>
      </div>
    </div>
  )
}
