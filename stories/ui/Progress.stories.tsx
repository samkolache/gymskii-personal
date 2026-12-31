import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"

const meta = {
  title: "UI/Progress",
  component: Progress,
  args: { value: 62 },
  argTypes: { value: { control: { type: "range", min: 0, max: 100 } } },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof Progress>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { value: 0 } }
export const Full: Story = { args: { value: 100 } }

export const WithLabel: Story = {
  render: (args) => (
    <Progress {...args}>
      <ProgressLabel>Protein</ProgressLabel>
      <ProgressValue />
    </Progress>
  ),
}
