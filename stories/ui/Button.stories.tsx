import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"

const meta = {
  title: "UI/Button",
  component: Button,
  args: { children: "Start workout" },
  argTypes: {
    variant: { control: "select", options: ["default", "outline", "secondary", "ghost", "destructive", "link"] },
    size: { control: "select", options: ["xs", "sm", "default", "lg", "icon", "icon-xs", "icon-sm", "icon-lg"] },
    disabled: { control: "boolean" },
  },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Outline: Story = { args: { variant: "outline" } }
export const Secondary: Story = { args: { variant: "secondary" } }
export const Ghost: Story = { args: { variant: "ghost" } }
export const Destructive: Story = { args: { variant: "destructive", children: "Delete" } }
export const Link: Story = { args: { variant: "link", children: "View all" } }
export const Disabled: Story = { args: { disabled: true } }

export const WithIcon: Story = {
  render: (args) => (
    <Button {...args}>
      <Plus data-icon="inline-start" />
      Add exercise
    </Button>
  ),
}

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {(["default", "outline", "secondary", "ghost", "destructive", "link"] as const).map((v) => (
        <Button key={v} variant={v}>
          {v}
        </Button>
      ))}
    </div>
  ),
}

export const AllSizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {(["xs", "sm", "default", "lg"] as const).map((s) => (
        <Button key={s} size={s}>
          {s}
        </Button>
      ))}
      {(["icon-xs", "icon-sm", "icon", "icon-lg"] as const).map((s) => (
        <Button key={s} size={s} variant="outline" aria-label="Delete">
          <Trash2 />
        </Button>
      ))}
    </div>
  ),
}
