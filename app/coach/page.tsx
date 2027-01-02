"use client"

import { useRouter } from "next/navigation"
import { CoachChatContainer } from "@/app/components/coach/CoachChatContainer"

export default function CoachPage() {
  const router = useRouter()

  return (
    <div className="flex h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] flex-col md:h-dvh">
      <h1 className="sr-only">Coach</h1>
      <CoachChatContainer className="flex-1" onClose={() => router.push("/")} />
    </div>
  )
}
