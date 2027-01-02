import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { ChatBubble } from "@/app/components/coach/ChatBubble"
import type { ChatMessage } from "@/app/components/coach/types"
import { CoachComponentView } from "@/components/registry-ui"
import { cardReply, cardsReply, longReply, longWordMessage, planReply, userMessage } from "./mocks"

function cards(components: ChatMessage["components"]) {
  return components.map((component) => (
    <CoachComponentView key={component.name} component={component} />
  ))
}

const meta = {
  title: "Coach/ChatBubble",
  component: ChatBubble,
  // About the width of the thread on a 375px phone.
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof ChatBubble>

export default meta
type Story = StoryObj<typeof meta>

export const User: Story = { args: { role: "user", content: userMessage.content } }
export const Coach: Story = { args: { role: "assistant", content: longReply.content } }

export const Thinking: Story = { args: { role: "assistant", content: "", isStreaming: true } }
export const Streaming: Story = {
  args: { role: "assistant", content: longReply.content.slice(0, 90), isStreaming: true },
}

export const WithCard: Story = {
  args: {
    role: "assistant",
    content: cardReply.content,
    children: cards(cardReply.components),
  },
}
export const WithThreeCards: Story = {
  args: {
    role: "assistant",
    content: cardsReply.content,
    children: cards(cardsReply.components),
  },
}
export const WithPlan: Story = {
  args: {
    role: "assistant",
    content: planReply.content,
    children: cards(planReply.components),
  },
}
export const CardBeforeText: Story = {
  args: {
    role: "assistant",
    content: "",
    isStreaming: true,
    children: cards(cardReply.components),
  },
}
export const UnknownCard: Story = {
  args: {
    role: "assistant",
    content: cardReply.content,
    children: cards([{ name: "from_the_future", props: {} } as never]),
  },
}

export const LongWordUser: Story = { args: { role: "user", content: longWordMessage.content } }
export const LongWordCoach: Story = {
  args: { role: "assistant", content: longWordMessage.content },
}
