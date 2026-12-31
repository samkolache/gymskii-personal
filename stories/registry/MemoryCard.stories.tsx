import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { MemoryCard } from "@/components/registry-ui/MemoryCard"
import { memoryCard } from "./mocks"

const meta = {
  title: "Coach cards/Memory card",
  component: MemoryCard,
  args: memoryCard,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof MemoryCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
