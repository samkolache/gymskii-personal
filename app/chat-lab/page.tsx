"use client"

import { useRouter } from "next/navigation"
import { CoachChat } from "@/app/components/coach/CoachChat"
import { useCoachChat } from "@/app/components/coach/useCoachChat"

export default function ChatLabPage() {
  const router = useRouter()
  const { messages, status, error, firstName, readOnly, needsSignIn, send, stop, newChat } =
    useCoachChat()

  return (
    <div className="flex h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] flex-col md:h-dvh">
      <CoachChat
        className="flex-1"
        messages={messages}
        status={status}
        error={error}
        firstName={firstName}
        readOnly={readOnly}
        needsSignIn={needsSignIn}
        onSend={send}
        onStop={stop}
        onNewChat={newChat}
        onOpenHistory={() => {}}
        onClose={() => router.push("/")}
      />
    </div>
  )
}
