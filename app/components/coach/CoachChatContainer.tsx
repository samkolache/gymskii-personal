"use client"

import { CoachChat } from "./CoachChat"
import { useCoachChat } from "./useCoachChat"

type CoachChatContainerProps = {
  onClose: () => void
  className?: string
}

export function CoachChatContainer({ onClose, className }: CoachChatContainerProps) {
  const chat = useCoachChat()

  return (
    <CoachChat
      className={className}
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
      onDecideAction={chat.decideAction}
      onClose={onClose}
    />
  )
}
