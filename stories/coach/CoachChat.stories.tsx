import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { fn } from "storybook/test"
import { CoachChat } from "@/app/components/coach/CoachChat"
import type { ChatMessage, ChatStatus } from "@/app/components/coach/types"
import { cardReply, conversation, longReply, userMessage } from "./mocks"

const meta = {
  title: "Coach/CoachChat",
  component: CoachChat,
  args: {
    messages: conversation,
    status: "idle",
    onSend: fn(),
    onNewChat: fn(),
    onOpenHistory: fn(),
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
  args: { messages: [userMessage, { ...longReply, content: "" }], status: "streaming" },
}
export const Streaming: Story = {
  args: {
    messages: [userMessage, { ...longReply, content: longReply.content.slice(0, 90) }],
    status: "streaming",
  },
}

export const ErrorAfterMessage: Story = {
  args: { messages: [userMessage], error: "The coach didn't respond. Try again." },
}
export const ErrorOnLoad: Story = {
  args: { messages: [], error: "Couldn't load your chat. Try again." },
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function InteractiveChat(args: React.ComponentProps<typeof CoachChat>) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [status, setStatus] = useState<ChatStatus>("idle")

  async function handleSend(text: string) {
    const replyId = crypto.randomUUID()
    setStatus("streaming")
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", content: text, components: [] },
      { id: replyId, role: "assistant", content: "", components: [] },
    ])

    await wait(800)
    for (const word of cardReply.content.split(" ")) {
      setMessages((prev) =>
        prev.map((m) => (m.id === replyId ? { ...m, content: `${m.content}${word} ` } : m)),
      )
      await wait(60)
    }
    setStatus("idle")
  }

  return (
    <CoachChat
      {...args}
      messages={messages}
      status={status}
      onSend={handleSend}
      onNewChat={() => setMessages([])}
    />
  )
}

export const Interactive: Story = {
  args: { firstName: "Alex" },
  render: (args) => <InteractiveChat {...args} />,
}
