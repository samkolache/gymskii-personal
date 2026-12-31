import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { MUSCLE_GROUPS } from "@/lib/muscle-groups"

function Example({ size, disabled }: { size: "sm" | "default"; disabled: boolean }) {
  return (
    <Select defaultValue="Chest" disabled={disabled}>
      <SelectTrigger size={size} className="w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Upper body</SelectLabel>
          {MUSCLE_GROUPS.slice(0, 6).map((g) => (
            <SelectItem key={g} value={g}>
              {g}
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup>
          <SelectLabel>Lower body &amp; core</SelectLabel>
          {MUSCLE_GROUPS.slice(6).map((g) => (
            <SelectItem key={g} value={g}>
              {g}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

const meta = {
  title: "UI/Select",
  component: Example,
  args: { size: "default", disabled: false },
  argTypes: { size: { control: "inline-radio", options: ["default", "sm"] } },
} satisfies Meta<typeof Example>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Small: Story = { args: { size: "sm" } }
export const Disabled: Story = { args: { disabled: true } }
