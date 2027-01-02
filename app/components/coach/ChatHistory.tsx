"use client"

import { useEffect, useRef, useState, type MouseEvent, type RefObject } from "react"
import { Trash2 } from "lucide-react"
import { ConfirmDelete } from "@/app/components/shared/ConfirmDelete"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ChatHistoryState, DeleteChatResult } from "./types"

type ChatHistoryProps = {
  history: ChatHistoryState
  currentId: string | null
  deleting: boolean
  headingRef: RefObject<HTMLHeadingElement | null>
  onOpen: (id: string) => void
  onDelete: (id: string) => Promise<DeleteChatResult>
  onRetry: () => void
  onNewChat: () => void
}

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })

export function ChatHistory({
  history,
  currentId,
  deleting,
  headingRef,
  onOpen,
  onDelete,
  onRetry,
  onNewChat,
}: ChatHistoryProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const confirmRef = useRef<HTMLDivElement>(null)
  const trashButtonRef = useRef<HTMLElement | null>(null)
  const focusAfterDeleteRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (confirmingId) confirmRef.current?.focus()
  }, [confirmingId])

  useEffect(() => {
    if (deleting) return
    focusAfterDeleteRef.current?.focus()
    focusAfterDeleteRef.current = null
  }, [deleting])

  function askToDelete(event: MouseEvent<HTMLElement>, id: string) {
    trashButtonRef.current = event.currentTarget
    setConfirmingId(id)
  }

  function cancelDelete() {
    setConfirmingId(null)
    trashButtonRef.current?.focus()
  }

  async function confirmDelete(id: string) {
    const nextRow = confirmRef.current?.closest("li")?.nextElementSibling
    const nextChat = nextRow?.querySelector("button")
    confirmRef.current?.focus()

    const result = await onDelete(id)
    focusAfterDeleteRef.current = result.ok ? (nextChat ?? headingRef.current) : confirmRef.current
    return result
  }

  if (history.status === "loading") {
    return <p className="text-caption text-muted-foreground">Loading…</p>
  }

  if (history.status === "error") {
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="w-full rounded-xl border border-danger px-4 py-3 text-caption">
          {history.error}
        </p>
        <Button variant="outline" className="h-11 px-4" onClick={onRetry}>
          Try again
        </Button>
      </div>
    )
  }

  if (history.conversations.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4">
        <div className="flex flex-col gap-1">
          <h3>No chats yet</h3>
          <p className="text-caption text-muted-foreground">Your chats are saved here.</p>
        </div>
        <Button className="h-11 px-4" onClick={onNewChat}>Start a chat</Button>
      </div>
    )
  }

  return (
    <ul className="flex flex-col gap-2">
      {history.conversations.map((chat) => {
        const isCurrent = chat.id === currentId

        return (
          <li
            key={chat.id}
            className={cn(
              "rounded-xl border border-border bg-bg-1 shadow-elev-1",
              isCurrent && "border-primary",
            )}
          >
            <div className="flex items-center gap-1 pr-2">
              <button
                type="button"
                disabled={deleting}
                aria-current={isCurrent ? "true" : undefined}
                onClick={() => onOpen(chat.id)}
                className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 rounded-xl px-4 py-3 text-left transition-colors outline-none hover:bg-bg-2 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
              >
                <span className="w-full truncate text-caption">{chat.title}</span>
                <span className="text-small text-muted-foreground">
                  {dateFormat.format(new Date(chat.updatedAt))}
                  {isCurrent && " · Current chat"}
                </span>
              </button>
              <Button
                variant="ghost"
                className="size-11 rounded-full text-muted-foreground"
                aria-label={`Delete chat: ${chat.title}`}
                disabled={deleting}
                onClick={(event) => askToDelete(event, chat.id)}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </div>

            {confirmingId === chat.id && (
              <div
                ref={confirmRef}
                role="group"
                aria-label={`Delete chat: ${chat.title}`}
                tabIndex={-1}
                className="rounded-b-xl border-t border-divider px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ConfirmDelete
                  question="Delete this chat and its messages?"
                  action={() => confirmDelete(chat.id)}
                  onCancel={cancelDelete}
                  className="[&_button]:h-11 [&_button]:px-4"
                />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
