import { useRef, useState, type ComponentProps } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { fn } from "storybook/test"
import { CoachChat } from "@/app/components/coach/CoachChat"
import type { ActionDecision, ChatHistoryState, ChatMessage, ChatStatus } from "@/app/components/coach/types"
import {
  cardsReply,
  chatHistory,
  conversation,
  longConversation,
  doneAction,
  longReply,
  proposalQuestion,
  proposalReply,
  userMessage,
} from "./mocks"

const decideNothing: ComponentProps<typeof CoachChat>["onDecideAction"] = async () => ({
  ok: false,
  error: "This story doesn't save anything.",
})

const meta = {
  title: "Coach/CoachChat",
  component: CoachChat,
  args: {
    messages: conversation,
    conversationId: "c2",
    status: "idle",
    history: chatHistory,
    onSend: fn(),
    onStop: fn(),
    onNewChat: fn(),
    onLoadHistory: fn(),
    onOpenChat: fn(),
    onDeleteChat: async () => ({ ok: true }),
    onDecideAction: decideNothing,
    onClose: fn(),
    className: "h-[42rem] max-w-sm overflow-hidden rounded-2xl border border-border",
  },
} satisfies Meta<typeof CoachChat>

export default meta
type Story = StoryObj<typeof meta>

export const Messages: Story = {}
export const Loading: Story = { args: { messages: [], status: "loading" } }
export const Empty: Story = { args: { messages: [], firstName: "Alex" } }
export const EmptyNoName: Story = { args: { messages: [] } }

export const Thinking: Story = {
  args: { messages: [userMessage, { ...longReply, content: "" }], status: "sending" },
}
export const UsingTool: Story = {
  args: {
    messages: [userMessage, { ...longReply, content: "" }],
    status: "sending",
    activity: "Checking your training log…",
  },
}
export const UsingToolAfterText: Story = {
  args: {
    messages: [userMessage, { ...longReply, content: "Let me look at your last few sessions." }],
    status: "streaming",
    activity: "Checking your training log…",
  },
}
export const Streaming: Story = {
  args: {
    messages: [userMessage, { ...longReply, content: longReply.content.slice(0, 90) }],
    status: "streaming",
  },
}

export const Stopped: Story = {
  args: { messages: [userMessage, { ...longReply, content: longReply.content.slice(0, 90) }] },
}

export const Proposal: Story = { args: { messages: [proposalQuestion, proposalReply] } }
export const ProposalWhileReplying: Story = {
  args: {
    messages: [proposalQuestion, { ...proposalReply, content: "Cable Fly is ready" }],
    status: "streaming",
  },
}
export const ProposalUnreachable: Story = {
  args: {
    messages: [proposalQuestion, proposalReply],
    onDecideAction: async () => ({
      ok: false,
      error: "Couldn't check that this went through. Press the button again. It can't run twice.",
    }),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Confirm" }))
  },
}
export const ProposalReadOnlyDemo: Story = {
  args: { messages: [proposalQuestion, proposalReply], readOnly: true },
}

export const ScrolledUp: Story = {
  args: { messages: longConversation },
  play: async ({ canvas }) => {
    canvas.getByRole("log").scrollTop = 0
    await canvas.findByRole("button", { name: "Latest" })
  },
}

export const HistoryFailed: Story = {
  args: {
    history: { status: "error", conversations: [], error: "Couldn't load your chats. Try again." },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Chat history" }))
  },
}

export const Failed: Story = {
  args: {
    messages: conversation,
    status: "error",
    error: "The coach didn't respond. Try again.",
  },
}
export const FailedMidReply: Story = {
  args: {
    messages: [userMessage, { ...longReply, content: longReply.content.slice(0, 90) }],
    status: "error",
    error: "Couldn't reach the coach. Check your connection and try again.",
  },
}
export const SignedOut: Story = {
  args: { messages: [], status: "error", error: "You're signed out.", needsSignIn: true },
}
export const ReadOnlyDemo: Story = { args: { readOnly: true } }
export const ReadOnlyDemoEmpty: Story = { args: { messages: [], readOnly: true } }
export const ErrorOnLoad: Story = {
  args: { messages: [], status: "error", error: "Couldn't load your chat. Try again." },
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

type InteractiveChatProps = ComponentProps<typeof CoachChat> & { reply: ChatMessage }

function InteractiveChat({ reply, ...args }: InteractiveChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [status, setStatus] = useState<ChatStatus>("idle")
  const [activity, setActivity] = useState<string | null>(null)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [history, setHistory] = useState<ChatHistoryState>(chatHistory)
  const stoppedRef = useRef(false)

  async function handleSend(text: string) {
    const replyId = crypto.randomUUID()
    stoppedRef.current = false
    setStatus("sending")
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", content: text, components: [], actions: [] },
      { id: replyId, role: "assistant", content: "", components: [], actions: [] },
    ])

    await wait(800)
    if (!stoppedRef.current) setActivity("Checking your training log…")
    await wait(800)
    setActivity(null)
    for (const card of reply.components) {
      if (stoppedRef.current) break
      setMessages((prev) =>
        prev.map((m) => (m.id === replyId ? { ...m, components: [...m.components, card] } : m)),
      )
      await wait(600)
    }
    if (!stoppedRef.current) {
      setStatus("streaming")
      setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, actions: reply.actions } : m)))
    }
    for (const word of reply.content.split(" ")) {
      if (stoppedRef.current) break
      setMessages((prev) =>
        prev.map((m) => (m.id === replyId ? { ...m, content: `${m.content}${word} ` } : m)),
      )
      await wait(60)
    }
    setMessages((prev) => prev.filter((m) => m.id !== replyId || m.content || m.components.length > 0))
    setStatus("idle")
    return true
  }

  async function handleDecide(id: string, decision: ActionDecision) {
    await wait(800)
    const action =
      decision === "confirm" ? doneAction : { ...doneAction, status: "cancelled" as const, outcome: null }
    setMessages((prev) =>
      prev.map((m) => ({ ...m, actions: m.actions.map((a) => (a.id === id ? action : a)) })),
    )
    return { ok: true as const, action }
  }

  function handleNewChat() {
    setMessages([])
    setConversationId(null)
  }

  async function handleDelete(id: string) {
    await wait(800)
    setHistory((prev) => ({
      ...prev,
      conversations: prev.conversations.filter((chat) => chat.id !== id),
    }))
    if (id === conversationId) handleNewChat()
    return { ok: true as const }
  }

  return (
    <CoachChat
      {...args}
      messages={messages}
      conversationId={conversationId}
      status={status}
      activity={activity}
      history={history}
      onSend={handleSend}
      onStop={() => {
        stoppedRef.current = true
      }}
      onNewChat={handleNewChat}
      onOpenChat={(id) => {
        setConversationId(id)
        setMessages(conversation)
      }}
      onDeleteChat={handleDelete}
      onDecideAction={handleDecide}
    />
  )
}

export const Interactive: Story = {
  args: { firstName: "Alex" },
  render: (args) => <InteractiveChat {...args} reply={{ ...longReply, components: [], actions: [] }} />,
}
export const InteractiveTallCards: Story = {
  render: (args) => <InteractiveChat {...args} reply={cardsReply} />,
}
export const InteractiveProposal: Story = {
  render: (args) => <InteractiveChat {...args} reply={proposalReply} />,
}
