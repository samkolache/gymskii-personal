"use client"

import { useEffect, useRef, useState } from "react"
import { readEvents } from "@/lib/chat/events"
import type { ChatMessage, ChatStatus } from "./types"

const NO_REPLY = "The coach didn't respond. Try again."
const LOAD_FAILED = "Couldn't load your chat. Try again."
const CONNECTION_LOST = "Couldn't reach the coach. Check your connection and try again."

const SIGN_IN_ERRORS: Record<number, string> = {
  401: "You're signed out.",
  403: "This is a read-only demo.",
}

class ReplyError extends Error {}

export function useCoachChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [status, setStatus] = useState<ChatStatus>("loading")
  const [error, setError] = useState<string | null>(null)
  const [needsSignIn, setNeedsSignIn] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [firstName, setFirstName] = useState<string | undefined>()
  const [readOnly, setReadOnly] = useState(false)
  const requestRef = useRef<AbortController | null>(null)

  useEffect(() => () => requestRef.current?.abort(), [])

  useEffect(() => {
    const request = new AbortController()

    async function load() {
      try {
        const response = await fetch("/api/chat", { signal: request.signal })
        if (response.status === 401) setNeedsSignIn(true)
        if (!response.ok) {
          throw new ReplyError(SIGN_IN_ERRORS[response.status] ?? LOAD_FAILED)
        }

        const data = await response.json()
        setFirstName(data.firstName ?? undefined)
        setReadOnly(data.readOnly)
        setMessages(data.messages)
        setStatus("idle")
      } catch (e) {
        if (request.signal.aborted) return
        setError(e instanceof ReplyError ? e.message : LOAD_FAILED)
        setStatus("error")
      }
    }

    load()
    return () => request.abort()
  }, [])

  async function send(text: string): Promise<boolean> {
    const content = text.trim()
    if (!content || requestRef.current) return false

    const request = new AbortController()
    requestRef.current = request
    const questionId = crypto.randomUUID()
    const replyId = crypto.randomUUID()
    let hasText = false

    setStatus("sending")
    setError(null)
    setNeedsSignIn(false)
    setMessages((prev) => [
      ...prev,
      { id: questionId, role: "user", content, components: [] },
      { id: replyId, role: "assistant", content: "", components: [] },
    ])

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content, conversationId }),
        signal: request.signal,
      })

      if (response.status in SIGN_IN_ERRORS) {
        setNeedsSignIn(true)
        throw new ReplyError(SIGN_IN_ERRORS[response.status])
      }
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null)
        throw new ReplyError(data?.error ?? NO_REPLY)
      }

      for await (const event of readEvents(response.body)) {
        if (event.type === "error") throw new ReplyError(event.message)
        if (event.type === "conversation") {
          setConversationId(event.id)
          continue
        }

        hasText = true
        setStatus("streaming")
        setMessages((prev) =>
          prev.map((m) => (m.id === replyId ? { ...m, content: m.content + event.delta } : m)),
        )
      }

      if (!hasText) throw new ReplyError(NO_REPLY)
      setStatus("idle")
      return true
    } catch (e) {
      const stopped = request.signal.aborted

      if (!hasText) {
        setMessages((prev) =>
          prev.filter((m) => m.id !== replyId && (stopped || m.id !== questionId)),
        )
      }
      if (stopped) {
        setStatus("idle")
        return true
      }

      setError(e instanceof ReplyError ? e.message : CONNECTION_LOST)
      setStatus("error")
      return hasText
    } finally {
      requestRef.current = null
    }
  }

  function stop() {
    requestRef.current?.abort()
  }

  function newChat() {
    if (requestRef.current) return
    setConversationId(null)
    setMessages([])
    setError(null)
    setNeedsSignIn(false)
    setStatus("idle")
  }

  return {
    messages,
    conversationId,
    firstName,
    readOnly,
    status,
    error,
    needsSignIn,
    send,
    stop,
    newChat,
  }
}
