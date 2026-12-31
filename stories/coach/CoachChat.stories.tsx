import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { fn } from "storybook/test"
import { CoachChat } from "@/app/components/coach/CoachChat"
import { conversation } from "./mocks"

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
