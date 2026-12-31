import type { ReactNode, Ref } from "react"
import type { ChatMessage } from "./types"

type ChatBubbleProps = {
  ref?: Ref<HTMLDivElement>
  role: ChatMessage["role"]
  content: string
  isStreaming?: boolean
  activity?: string | null
  children?: ReactNode
}

export function ChatBubble({ ref, role, content, isStreaming = false, activity, children }: ChatBubbleProps) {
  if (role === "user") {
    return (
      <div ref={ref} className="flex justify-end">
        <p className="max-w-[85%] rounded-2xl border border-border bg-bg-2 px-4 py-2.5 text-paragraph whitespace-pre-wrap wrap-anywhere">
          <span className="sr-only">You said: </span>
          {content}
        </p>
      </div>
    )
  }

  return (
    <div ref={ref} className="flex flex-col gap-3">
      <p className="sr-only">Coach said:</p>
      {children}
      {content && (
        <p className="text-paragraph whitespace-pre-wrap wrap-anywhere">{content}</p>
      )}
      {isStreaming && (activity || !content) && (
        <p className="text-paragraph text-muted-foreground">{activity ?? "Thinking…"}</p>
      )}
    </div>
  )
}
