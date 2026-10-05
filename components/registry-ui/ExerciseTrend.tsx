"use client"

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart"
import { cn } from "@/lib/utils"
import type { ExerciseTrendProps, TrendPoint } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

/* Recharts needs literal color strings, so read the tokens rather than re-typing hex. */
const ACCENT = "var(--primary)"
const BORDER = "var(--border)"
const TEXT = "var(--foreground)"
const MUTED = "var(--muted-foreground)"

const chartConfig = {
  oneRm: { label: "Est. 1RM", color: ACCENT },
} satisfies ChartConfig

type TooltipRenderProps = {
  active?: boolean
  payload?: { payload: TrendPoint }[]
}

function TrendTooltip({ active, payload }: TooltipRenderProps) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null

  return (
    <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-bg-3 px-3 py-2 shadow-elev-3">
      <span className="text-dash-caption text-muted-foreground">{point.label}</span>
      <span className="font-mono text-caption font-medium tabular-nums">{point.top}</span>
      <span className="font-mono text-dash-caption text-muted-foreground tabular-nums">
        est. 1RM {point.oneRm} lb
      </span>
    </div>
  )
}

// One exercise's best estimated 1RM on each day it was trained.
export function ExerciseTrend({ exercise, weeks, points }: ExerciseTrendProps) {
  const latest = points[points.length - 1]
  const change = Math.round((latest.oneRm - points[0].oneRm) * 10) / 10

  return (
    <section className={cn(CARD, "flex flex-col gap-3 p-4")}>
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className={cn(EYEBROW, "text-text-tertiary")}>Est. 1RM · last {weeks} weeks</p>
          <h4 className="truncate">{exercise}</h4>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <p className="font-mono text-h2 font-semibold tabular-nums">
            {latest.oneRm}
            <span className="text-caption font-normal text-muted-foreground"> lb</span>
          </p>
          <p
            className={cn(
              "font-mono text-dash-caption tabular-nums",
              change > 0 ? "text-success" : change < 0 ? "text-danger" : "text-text-tertiary",
            )}
          >
            {change > 0 && "+"}
            {change} lb since {points[0].label}
          </p>
        </div>
      </header>

      <ChartContainer
        config={chartConfig}
        className="aspect-auto h-36 w-full [&_.recharts-line-curve]:progress-glow"
      >
        <LineChart accessibilityLayer data={points} margin={{ top: 8, right: 12, bottom: 0, left: 12 }}>
          <CartesianGrid vertical={false} stroke={BORDER} strokeDasharray="4 4" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tickMargin={10}
            minTickGap={24}
            tick={{ fill: MUTED, fontSize: 12, fontFamily: "var(--font-sans)" }}
          />
          <YAxis hide domain={[(min: number) => min * 0.92, (max: number) => max * 1.05]} />
          <ChartTooltip cursor={{ stroke: BORDER, strokeDasharray: "4 4" }} content={<TrendTooltip />} />
          <Line
            dataKey="oneRm"
            type="monotone"
            stroke={ACCENT}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={{ r: 3, fill: ACCENT, stroke: "none" }}
            activeDot={{ r: 4.5, fill: ACCENT, stroke: TEXT, strokeWidth: 1.5 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartContainer>
    </section>
  )
}
