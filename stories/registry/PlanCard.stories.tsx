import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { PlanCard } from "@/components/registry-ui/PlanCard"
import { planCard } from "./mocks"

const meta = {
  title: "Coach cards/Plan card",
  component: PlanCard,
  args: planCard,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof PlanCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
