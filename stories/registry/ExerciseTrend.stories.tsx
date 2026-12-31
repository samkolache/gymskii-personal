import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { ExerciseTrend } from "@/components/registry-ui/ExerciseTrend"
import { exerciseTrend } from "./mocks"

const meta = {
  title: "Coach cards/Exercise trend",
  component: ExerciseTrend,
  args: exerciseTrend,
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof ExerciseTrend>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const TwoPoints: Story = {
  args: { weeks: 2, points: exerciseTrend.points.slice(-2) },
}
