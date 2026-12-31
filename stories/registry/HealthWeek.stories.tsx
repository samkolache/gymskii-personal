import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { HealthWeek } from "@/components/registry-ui/HealthWeek"
import { healthWeek } from "./mocks"

const meta = {
  title: "Coach cards/Health week",
  component: HealthWeek,
  args: healthWeek,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof HealthWeek>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Sleep: Story = { args: { metric: "sleep", goal: 420 } }
export const Calories: Story = { args: { metric: "calories", goal: 2600 } }
export const Protein: Story = { args: { metric: "protein", goal: 180 } }
export const All: Story = { args: { metric: "all", goal: null } }
