import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { ChatBubble } from "@/app/components/coach/ChatBubble"
import { CoachComponentView } from "@/components/registry-ui"
import { cardReply, longReply, longWordMessage, userMessage } from "./mocks"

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
    children: cardReply.components.map((component) => (
      <CoachComponentView key={component.name} component={component} />
    )),
  },
}

export const LongWordUser: Story = { args: { role: "user", content: longWordMessage.content } }
export const LongWordCoach: Story = {
  args: { role: "assistant", content: longWordMessage.content },
}
