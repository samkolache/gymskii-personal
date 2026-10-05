"use client"

import { Bar, BarChart, XAxis, YAxis } from "recharts"

import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart"
import type { WeekSteps } from "@/lib/health"

// The axis tops out here; a bigger day fills the chart and the tooltip
// carries the real count.
const MAX_STEPS = 10_000

const chartConfig = {
  bar: {
    label: "Steps",
    color: "var(--primary)",
  },
} satisfies ChartConfig

type ChartDay = WeekSteps["days"][number] & { bar: number | null }

type TooltipRenderProps = {
  active?: boolean
  payload?: { payload: ChartDay }[]
}

function StepsTooltip({ active, payload }: TooltipRenderProps) {
  const point = payload?.[0]?.payload
  if (!active || !point || point.steps == null) return null

  return (
    <div className="rounded-lg border border-border bg-bg-3 px-3 py-2 shadow-elev-3">
      <div className="text-dash-caption text-muted-foreground">{point.day}</div>
      <div className="font-mono text-dash-caption font-medium text-foreground tabular-nums">
        {point.steps.toLocaleString("en-US")} steps
      </div>
    </div>
  )
}

export function StepsChart({ days }: { days: WeekSteps["days"] }) {
  const data: ChartDay[] = days.map((d) => ({
    ...d,
    bar: d.steps == null ? null : Math.min(d.steps, MAX_STEPS),
  }))

  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-40 w-full">
      <BarChart accessibilityLayer data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <XAxis dataKey="day" axisLine={false} tickLine={false} tickMargin={10} />
        <YAxis
          width={36}
          axisLine={false}
          tickLine={false}
          domain={[0, MAX_STEPS]}
          ticks={[0, MAX_STEPS / 2, MAX_STEPS]}
          tickFormatter={(value: number) => (value === 0 ? "0" : `${value / 1000}k`)}
        />
        <ChartTooltip cursor={false} content={<StepsTooltip />} />
        {/* A radius past half the width is clamped, which makes the pill. */}
        <Bar dataKey="bar" fill="var(--color-bar)" barSize={24} radius={12} />
      </BarChart>
    </ChartContainer>
  )
}
