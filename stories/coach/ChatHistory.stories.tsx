import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { fn } from "storybook/test"
import { ChatHistory } from "@/app/components/coach/ChatHistory"
import type { DeleteChatResult } from "@/app/components/coach/types"
import { chatHistory } from "./mocks"

const meta = {
  title: "Coach/ChatHistory",
  component: ChatHistory,
  args: {
    history: chatHistory,
    currentId: "c2",
    deleting: false,
    headingRef: { current: null },
    onOpen: fn(),
    onDelete: async (): Promise<DeleteChatResult> => ({ ok: true }),
    onRetry: fn(),
    onNewChat: fn(),
  },
  decorators: [(Story) => <div className="max-w-sm"><Story /></div>],
} satisfies Meta<typeof ChatHistory>

export default meta
type Story = StoryObj<typeof meta>

export const List: Story = {}
export const Loading: Story = {
  args: { history: { status: "loading", conversations: [], error: null } },
}
export const Empty: Story = {
  args: { history: { status: "ready", conversations: [], error: null } },
}
export const ErrorOnLoad: Story = {
  args: {
    history: { status: "error", conversations: [], error: "Couldn't load your chats. Try again." },
  },
}

export const Confirming: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getAllByRole("button", { name: /^Delete chat/ })[0])
  },
}

export const DeleteFailed: Story = {
  args: {
    onDelete: async () => ({ ok: false, error: "Couldn't delete that chat. Try again." }),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getAllByRole("button", { name: /^Delete chat/ })[0])
    await userEvent.click(canvas.getByRole("button", { name: "Delete" }))
    await canvas.findByText("Couldn't delete that chat. Try again.")
  },
}
