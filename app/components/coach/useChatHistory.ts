"use client"

import { useEffect, useRef, useState } from "react"
import { chatRequest, errorMessage } from "./chatRequest"
import type { ChatHistoryState, DeleteChatResult } from "./types"

const LOAD_FAILED = "Couldn't load your chats. Try again."
const DELETE_FAILED = "Couldn't delete that chat. Try again."

export function useChatHistory() {
  const [history, setHistory] = useState<ChatHistoryState>({
    status: "loading",
    conversations: [],
    error: null,
  })
  const requestRef = useRef<AbortController | null>(null)

  useEffect(() => () => requestRef.current?.abort(), [])

  async function load() {
    requestRef.current?.abort()
    const request = new AbortController()
    requestRef.current = request
    setHistory({ status: "loading", conversations: [], error: null })

    try {
      const response = await chatRequest("/api/chat", { signal: request.signal }, LOAD_FAILED)
      const { conversations } = await response.json()
      if (request.signal.aborted) return
      setHistory({ status: "ready", conversations, error: null })
    } catch (e) {
      if (request.signal.aborted) return
      setHistory({ status: "error", conversations: [], error: errorMessage(e, LOAD_FAILED) })
    }
  }

  async function remove(id: string): Promise<DeleteChatResult> {
    try {
      await chatRequest(`/api/chat?conversation=${id}`, { method: "DELETE" }, DELETE_FAILED)
    } catch (e) {
      return { ok: false, error: errorMessage(e, DELETE_FAILED) }
    }

    setHistory((prev) => ({
      ...prev,
      conversations: prev.conversations.filter((chat) => chat.id !== id),
    }))
    return { ok: true }
  }

  return { history, load, remove }
}
