import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { NutritionDay } from "@/components/registry-ui/NutritionDay"
import { nutritionDay } from "./mocks"

const meta = {
  title: "Coach cards/Nutrition day",
  component: NutritionDay,
  args: nutritionDay,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof NutritionDay>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Yesterday: Story = { args: { label: "Yesterday", isToday: false } }
export const NoGoals: Story = {
  args: { rows: nutritionDay.rows.map((r) => ({ ...r, goal: null })) },
}
