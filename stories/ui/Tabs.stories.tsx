import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

function Example({ variant }: { variant: "default" | "line" }) {
  return (
    <Tabs defaultValue="week">
      <TabsList variant={variant}>
        <TabsTrigger value="week">Week</TabsTrigger>
        <TabsTrigger value="month">Month</TabsTrigger>
        <TabsTrigger value="year">Year</TabsTrigger>
      </TabsList>
      <TabsContent value="week" className="pt-3 text-caption text-muted-foreground">This week</TabsContent>
      <TabsContent value="month" className="pt-3 text-caption text-muted-foreground">This month</TabsContent>
      <TabsContent value="year" className="pt-3 text-caption text-muted-foreground">This year</TabsContent>
    </Tabs>
  )
}

const meta = {
  title: "UI/Tabs",
  component: Example,
  args: { variant: "default" },
  argTypes: { variant: { control: "inline-radio", options: ["default", "line"] } },
} satisfies Meta<typeof Example>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Line: Story = { args: { variant: "line" } }
