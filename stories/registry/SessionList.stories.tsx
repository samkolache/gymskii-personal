import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { SessionList } from "@/components/registry-ui/SessionList"
import { sessionList } from "./mocks"

const meta = {
  title: "Coach cards/Session list",
  component: SessionList,
  args: sessionList,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof SessionList>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
