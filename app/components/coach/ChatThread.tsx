"use client"

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react"
import Link from "next/link"
import { ArrowDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CoachComponentView } from "@/components/registry-ui"
import { ActionCard } from "./ActionCard"
import { ChatBubble } from "./ChatBubble"
import type { ActionDecision, ChatMessage, DecisionProgress } from "./types"

type ChatThreadProps = {
  threadRef: RefObject<HTMLDivElement | null>
  messages: ChatMessage[]
  replying: boolean
  activity?: string | null
  error?: string | null
  needsSignIn: boolean
  busy: boolean
  decision: DecisionProgress | null
  onDecideAction?: (id: string, decision: ActionDecision) => void
  children: ReactNode
}

const GAP_ABOVE_REPLY = 20

export function ChatThread({
  threadRef,
  messages,
  replying,
  activity,
  error,
  needsSignIn,
  busy,
  decision,
  onDecideAction,
  children,
}: ChatThreadProps) {
  const [atBottom, setAtBottom] = useState(true)
  const followingRef = useRef(false)
  const lastScrollTopRef = useRef(0)
  const contentRef = useRef<HTMLDivElement>(null)
  const lastMessageRef = useRef<HTMLDivElement>(null)
  const latestButtonRef = useRef<HTMLButtonElement>(null)
  const questionId = messages.findLast((message) => message.role === "user")?.id

  function checkPosition() {
    const thread = threadRef.current
    if (!thread) return

    const distanceFromBottom = thread.scrollHeight - thread.clientHeight - thread.scrollTop
    const isAtBottom = distanceFromBottom < 2
    followingRef.current = isAtBottom
    lastScrollTopRef.current = thread.scrollTop
    setAtBottom(isAtBottom)
    if (isAtBottom && document.activeElement === latestButtonRef.current) {
      thread.focus({ preventScroll: true })
    }
  }

  function handleScroll() {
    const thread = threadRef.current
    if (!thread) return
    const scrolledUp = thread.scrollTop < lastScrollTopRef.current
    if (scrolledUp || !followingRef.current) checkPosition()
  }

  function scrollToLatest() {
    const thread = threadRef.current
    if (!thread) return
    thread.scrollTop = thread.scrollHeight
    checkPosition()
  }

  const startAtLatest = useEffectEvent(() => {
    if (questionId) scrollToLatest()
  })

  const followReply = useEffectEvent(() => {
    const thread = threadRef.current
    const lastMessage = messages.at(-1)
    if (!thread || !lastMessage) return

    if (followingRef.current) {
      const replyTop = (lastMessageRef.current?.offsetTop ?? 0) - GAP_ABOVE_REPLY
      const hasCard = lastMessage.components.length > 0 || lastMessage.actions.length > 0
      const keepCardInView = hasCard && thread.scrollTop <= replyTop
      thread.scrollTop = keepCardInView ? replyTop : thread.scrollHeight
    }
    checkPosition()
  })

  useLayoutEffect(() => startAtLatest(), [questionId])

  useEffect(() => {
    if (!threadRef.current || !contentRef.current) return
    const observer = new ResizeObserver(() => followReply())
    observer.observe(threadRef.current)
    observer.observe(contentRef.current)
    return () => observer.disconnect()
  }, [threadRef])

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={threadRef}
        role="log"
        aria-live="off"
        aria-label="Conversation"
        tabIndex={0}
        onScroll={handleScroll}
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <div ref={contentRef} className="flex flex-1 shrink-0 flex-col gap-5 p-5">
          {children}

          {messages.map((message, i) => {
            const isLast = i === messages.length - 1

            return (
              <ChatBubble
                key={message.id}
                ref={isLast ? lastMessageRef : undefined}
                role={message.role}
                content={message.content}
                isStreaming={replying && isLast}
                activity={activity}
              >
                {message.components.map((component, i) => (
                  <CoachComponentView key={i} component={component} />
                ))}
                {message.actions.map((action) => (
                  <ActionCard
                    key={action.id}
                    action={action}
                    message={decision?.id === action.id ? decision.message : undefined}
                    disabled={busy}
                    onDecide={onDecideAction && ((choice) => onDecideAction(action.id, choice))}
                  />
                ))}
              </ChatBubble>
            )
          })}

          {error && (
            <p role="alert" className="rounded-xl border border-danger px-4 py-3 text-caption">
              {error}
              {needsSignIn && (
                <>
                  {" "}
                  <Link href="/login" className="text-primary-text underline underline-offset-4">
                    Sign in
                  </Link>{" "}
                  to chat.
                </>
              )}
            </p>
          )}
        </div>
      </div>

      {messages.length > 0 && !atBottom && (
        <Button
          ref={latestButtonRef}
          variant="outline"
          className="absolute bottom-3 left-1/2 h-11 -translate-x-1/2 rounded-full border-border-strong bg-bg-2 px-4 text-foreground shadow-elev-2 hover:bg-bg-3"
          onClick={scrollToLatest}
        >
          <ArrowDown aria-hidden="true" />
          Latest
        </Button>
      )}
    </div>
  )
}
