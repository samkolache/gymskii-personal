"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { readEvents } from "@/lib/chat/events"
import { CUT_OFF_REPLY } from "@/lib/chat/types"
import { ChatError, chatRequest, errorMessage, isMissingChat, isSignInError } from "./chatRequest"
import type {
  ActionDecision,
  ChatMessage,
  ChatStatus,
  DecideActionResult,
  DeleteChatResult,
} from "./types"
import { toolStatus } from "./toolStatus"
import { useChatHistory } from "./useChatHistory"

const NO_REPLY = "The coach didn't respond. Try again."
const LOAD_FAILED = "Couldn't load your chat. Try again."
const CONNECTION_LOST = "Couldn't reach the coach. Check your connection and try again."
const DECISION_LOST = "Couldn't check that this went through. Press the button again. It can't run twice."
const DECISION_TIMEOUT_MS = 20_000

export function useCoachChat() {
  const router = useRouter()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [status, setStatus] = useState<ChatStatus>("loading")
  const [activity, setActivity] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [needsSignIn, setNeedsSignIn] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [firstName, setFirstName] = useState<string | undefined>()
  const [readOnly, setReadOnly] = useState(false)
  const requestRef = useRef<AbortController | null>(null)
  const { history, load: loadHistory, remove } = useChatHistory()

  useEffect(() => () => requestRef.current?.abort(), [])

  useEffect(() => {
    const request = new AbortController()

    async function load() {
      try {
        const response = await chatRequest("/api/chat", { signal: request.signal }, LOAD_FAILED)
        const data = await response.json()
        setFirstName(data.firstName ?? undefined)
        setReadOnly(data.readOnly)
        setMessages(data.messages)
        setStatus("idle")
      } catch (e) {
        if (request.signal.aborted) return
        showError(e, LOAD_FAILED)
      }
    }

    load()
    return () => request.abort()
  }, [])

  function showError(e: unknown, fallback: string) {
    setError(errorMessage(e, fallback))
    setNeedsSignIn(isSignInError(e))
    setStatus("error")
  }

  async function send(text: string): Promise<boolean> {
    const content = text.trim()
    if (!content || requestRef.current) return false

    const request = new AbortController()
    requestRef.current = request
    const questionId = crypto.randomUUID()
    const replyId = crypto.randomUUID()
    let hasReply = false

    function updateReply(change: (reply: ChatMessage) => ChatMessage) {
      setMessages((prev) => prev.map((m) => (m.id === replyId ? change(m) : m)))
    }

    setStatus("sending")
    setError(null)
    setNeedsSignIn(false)
    setMessages((prev) => [
      ...prev,
      { id: questionId, role: "user", content, components: [], actions: [] },
      { id: replyId, role: "assistant", content: "", components: [], actions: [] },
    ])

    try {
      const response = await chatRequest(
        "/api/chat",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: content, conversationId }),
          signal: request.signal,
        },
        NO_REPLY,
      )
      if (!response.body) throw new ChatError(NO_REPLY)

      for await (const event of readEvents(response.body)) {
        if (event.type === "error") throw new ChatError(event.message)
        if (event.type === "conversation") {
          setConversationId(event.id)
          continue
        }
        if (event.type === "tool") {
          setActivity(toolStatus(event.name))
          continue
        }

        hasReply = true
        setActivity(null)
        if (event.type === "component") {
          updateReply((reply) => ({
            ...reply,
            components: [...reply.components, event.component],
          }))
          continue
        }
        if (event.type === "proposal") {
          updateReply((reply) => ({ ...reply, actions: [...reply.actions, event.action] }))
          continue
        }

        setStatus("streaming")
        updateReply((reply) => ({ ...reply, content: reply.content + event.delta }))
      }

      if (!hasReply) throw new ChatError(NO_REPLY)
      setStatus("idle")
      return true
    } catch (e) {
      const stopped = request.signal.aborted

      if (!hasReply) {
        setMessages((prev) =>
          prev.filter((m) => m.id !== replyId && (stopped || m.id !== questionId)),
        )
      }
      if (stopped) {
        setStatus("idle")
        return true
      }

      if (isMissingChat(e)) clearThread()
      showError(e, CONNECTION_LOST)
      return hasReply
    } finally {
      updateReply((reply) => ({ ...reply, content: reply.content || CUT_OFF_REPLY }))
      setActivity(null)
      requestRef.current = null
    }
  }

  function stop() {
    requestRef.current?.abort()
  }

  function clearThread() {
    setConversationId(null)
    setMessages([])
    setError(null)
    setNeedsSignIn(false)
  }

  function newChat() {
    if (requestRef.current) return
    clearThread()
    setStatus("idle")
  }

  async function openChat(id: string) {
    if (requestRef.current) return

    const request = new AbortController()
    requestRef.current = request
    clearThread()
    setStatus("loading")

    try {
      const response = await chatRequest(
        `/api/chat?conversation=${id}`,
        { signal: request.signal },
        LOAD_FAILED,
      )
      const data = await response.json()
      setConversationId(id)
      setMessages(data.messages)
      setStatus("idle")
    } catch (e) {
      if (!request.signal.aborted) showError(e, LOAD_FAILED)
    } finally {
      requestRef.current = null
    }
  }

  async function deleteChat(id: string): Promise<DeleteChatResult> {
    const result = await remove(id)
    if (result.ok && id === conversationId) newChat()
    return result
  }

  async function decideAction(id: string, decision: ActionDecision): Promise<DecideActionResult> {
    try {
      const response = await chatRequest(
        "/api/chat/actions",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, decision }),
          signal: AbortSignal.timeout(DECISION_TIMEOUT_MS),
        },
        DECISION_LOST,
      )
      const { action } = await response.json()
      setMessages((prev) =>
        prev.map((message) => ({
          ...message,
          actions: message.actions.map((a) => (a.id === id ? action : a)),
        })),
      )
      if (action.status === "done") router.refresh()
      return { ok: true, action }
    } catch (e) {
      return { ok: false, error: errorMessage(e, DECISION_LOST) }
    }
  }

  return {
    messages,
    conversationId,
    firstName,
    readOnly,
    status,
    activity,
    error,
    needsSignIn,
    send,
    stop,
    newChat,
    history,
    loadHistory,
    openChat,
    deleteChat,
    decideAction,
  }
}
