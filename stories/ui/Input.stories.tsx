import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Input } from "@/components/ui/input"
import { labelClass } from "@/app/components/shared/fieldStyles"

const meta = {
  title: "UI/Input",
  component: Input,
  args: { placeholder: "Exercise name" },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof Input>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Filled: Story = { args: { defaultValue: "Incline dumbbell press" } }
export const Number: Story = { args: { type: "number", placeholder: "lb", defaultValue: 47.5 } }
export const Invalid: Story = { args: { "aria-invalid": true, defaultValue: "???" } }
export const Disabled: Story = { args: { disabled: true, defaultValue: "Locked" } }

export const WithLabel: Story = {
  render: (args) => (
    <label className="flex flex-col gap-2">
      <span className={labelClass}>Exercise</span>
      <Input {...args} />
    </label>
  ),
}
