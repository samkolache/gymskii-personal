import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Trophy } from "lucide-react"
import { Badge } from "@/components/ui/badge"

const meta = {
  title: "UI/Badge",
  component: Badge,
  args: { children: "PR" },
  argTypes: { tone: { control: "inline-radio", options: ["primary", "success", "neutral"] } },
} satisfies Meta<typeof Badge>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {}
export const Success: Story = { args: { tone: "success", children: "New PR" } }
export const Neutral: Story = { args: { tone: "neutral", children: "New" } }

export const WithIcon: Story = {
  render: (args) => (
    <Badge {...args}>
      <Trophy />
      PR
    </Badge>
  ),
}

export const AllTones: Story = {
  render: () => (
    <div className="flex gap-2">
      <Badge tone="primary">PR</Badge>
      <Badge tone="success">New PR</Badge>
      <Badge tone="neutral">New</Badge>
    </div>
  ),
}
