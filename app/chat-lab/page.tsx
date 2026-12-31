"use client"

import { useRouter } from "next/navigation"
import { CoachChat } from "@/app/components/coach/CoachChat"
import { useCoachChat } from "@/app/components/coach/useCoachChat"

export default function ChatLabPage() {
  const router = useRouter()
  const chat = useCoachChat()

  return (
    <div className="flex h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] flex-col md:h-dvh">
      <CoachChat
        className="flex-1"
        messages={chat.messages}
        conversationId={chat.conversationId}
        status={chat.status}
        activity={chat.activity}
        error={chat.error}
        firstName={chat.firstName}
        readOnly={chat.readOnly}
        needsSignIn={chat.needsSignIn}
        history={chat.history}
        onSend={chat.send}
        onStop={chat.stop}
        onNewChat={chat.newChat}
        onLoadHistory={chat.loadHistory}
        onOpenChat={chat.openChat}
        onDeleteChat={chat.deleteChat}
        onClose={() => router.push("/")}
      />
    </div>
  )
}
