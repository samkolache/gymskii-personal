import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

const data = [
  { day: "Mon", push: 18, pull: 12 },
  { day: "Tue", push: 0, pull: 16 },
  { day: "Wed", push: 14, pull: 0 },
  { day: "Thu", push: 20, pull: 10 },
  { day: "Fri", push: 0, pull: 18 },
  { day: "Sat", push: 12, pull: 8 },
  { day: "Sun", push: 0, pull: 0 },
]

const config = {
  push: { label: "Push sets", color: "var(--chart-1)" },
  pull: { label: "Pull sets", color: "var(--chart-3)" },
} satisfies ChartConfig

function Example() {
  return (
    <ChartContainer config={config} className="h-64 w-full max-w-xl">
      <BarChart data={data}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="push" fill="var(--color-push)" radius={4} />
        <Bar dataKey="pull" fill="var(--color-pull)" radius={4} />
      </BarChart>
    </ChartContainer>
  )
}

const meta = { title: "UI/Chart", component: Example } satisfies Meta<typeof Example>
export default meta
export const Bars: StoryObj<typeof meta> = {}
