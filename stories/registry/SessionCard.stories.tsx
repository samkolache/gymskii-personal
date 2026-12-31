import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { SessionCard } from "@/components/registry-ui/SessionCard"
import { sessionCard } from "./mocks"

const meta = {
  title: "Coach cards/Session card",
  component: SessionCard,
  args: sessionCard,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof SessionCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NoNotes: Story = { args: { notes: null, prCount: 0, duration: "—" } }
