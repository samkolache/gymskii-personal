import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { fn } from "storybook/test"
import { ChatSuggestion } from "@/app/components/coach/ChatSuggestion"

const meta = {
  title: "Coach/ChatSuggestion",
  component: ChatSuggestion,
  args: { text: "How's my incline press going?", onSelect: fn() },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof ChatSuggestion>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
export const LongText: Story = {
  args: { text: "What should I focus on next session if my shoulder still feels sore?" },
}
