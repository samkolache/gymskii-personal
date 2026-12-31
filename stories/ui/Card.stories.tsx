import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

const meta = {
  title: "UI/Card",
  component: Card,
  argTypes: { size: { control: "inline-radio", options: ["default", "sm"] } },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
  render: (args) => (
    <Card {...args}>
      <CardHeader>
        <CardTitle>Push day</CardTitle>
        <CardDescription>Sun, Sep 28 · 60 min</CardDescription>
        <CardAction>
          <Button variant="ghost" size="icon-sm" aria-label="More">
            <MoreHorizontal />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <p className="text-caption text-muted-foreground">18 sets across 5 exercises, with 2 PRs.</p>
      </CardContent>
      <CardFooter className="border-t border-divider py-3">
        <Button className="w-full">Repeat workout</Button>
      </CardFooter>
    </Card>
  ),
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Small: Story = { args: { size: "sm" } }
