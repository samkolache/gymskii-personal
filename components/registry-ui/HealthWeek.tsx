"use client"

import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart"
import { cn } from "@/lib/utils"
import type { HealthMetric, HealthWeekProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

/* Recharts needs literal color strings, so read the tokens rather than re-typing hex. */
const ACCENT = "var(--primary)"
const BORDER = "var(--border)"
const MUTED = "var(--muted-foreground)"
const GOAL = "var(--fg-tertiary)"

type Day = HealthWeekProps["days"][number]

const hours = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`

// How each measure is read off a day and written out. null is a day with
// nothing recorded, which the chart leaves as a gap.
const METRICS: Record<
  HealthMetric,
  { title: string; value: (d: Day) => number | null; format: (n: number) => string }
> = {
  calories: { title: "Calories", value: (d) => d.calories, format: (n) => `${n.toLocaleString("en-US")} kcal` },
  protein: { title: "Protein", value: (d) => d.protein, format: (n) => `${n} g` },
  sleep: { title: "Sleep", value: (d) => d.sleepMinutes, format: hours },
  steps: { title: "Steps", value: (d) => d.steps, format: (n) => n.toLocaleString("en-US") },
}

type Point = { label: string; isToday: boolean; value: number | null; text: string }

function WeekTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  const point = payload?.[0]?.payload
  if (!active || !point || point.value == null) return null

  return (
    <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-bg-3 px-3 py-2 shadow-elev-3">
      <span className="text-dash-caption text-muted-foreground">
        {point.label}
        {point.isToday && " · so far"}
      </span>
      <span className="font-mono text-caption font-medium tabular-nums">{point.text}</span>
    </div>
  )
}

const chartConfig = { value: { label: "Value", color: ACCENT } } satisfies ChartConfig

function MetricChart({ metric, goal, days }: { metric: HealthMetric; goal: number | null; days: Day[] }) {
  const { title, value, format } = METRICS[metric]
  const points: Point[] = days.map((d) => {
    const v = value(d)
    return { label: d.label, isToday: d.isToday, value: v, text: v == null ? "" : format(v) }
  })

  // Today is still filling in, so it stays out of the average.
  const settled = points.filter((p) => p.value != null && !p.isToday).map((p) => p.value as number)
  const average = settled.length > 0 ? Math.round(settled.reduce((a, b) => a + b, 0) / settled.length) : null
  const missing = points.filter((p) => p.value == null).length

  return (
    <section className={cn(CARD, "flex flex-col gap-3 p-4")}>
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className={cn(EYEBROW, "text-text-tertiary")}>Last {days.length} days</p>
          <h4>{title}</h4>
        </div>
        {average != null && (
          <div className="flex shrink-0 flex-col items-end gap-0.5">
            <p className="font-mono text-h2 font-semibold tabular-nums">{format(average)}</p>
            <p className="text-dash-caption text-text-tertiary">
              daily average{goal != null && ` · goal ${format(goal)}`}
            </p>
          </div>
        )}
      </header>

      <ChartContainer config={chartConfig} className="aspect-auto h-36 w-full">
        <BarChart accessibilityLayer data={points} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
          <CartesianGrid vertical={false} stroke={BORDER} strokeDasharray="4 4" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tickMargin={10}
            tick={{ fill: MUTED, fontSize: 12, fontFamily: "var(--font-sans)" }}
          />
          {/* Room above the tallest bar or the goal, whichever is higher. */}
          <YAxis hide domain={[0, (max: number) => Math.max(max, goal ?? 0) * 1.1]} />
          <ChartTooltip cursor={{ fill: "var(--bg-2)" }} content={<WeekTooltip />} />
          {goal != null && <ReferenceLine y={goal} stroke={GOAL} strokeDasharray="4 4" />}
          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
            {points.map((p) => (
              <Cell key={p.label} fill={ACCENT} fillOpacity={p.isToday ? 0.45 : 1} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>

      {missing > 0 && (
        <p className="text-dash-caption text-text-tertiary">
          {missing} {missing === 1 ? "day" : "days"} with nothing {metric === "sleep" ? "recorded" : "logged"} —
          shown as gaps, not zeros.
        </p>
      )}
    </section>
  )
}

function WeekTable({ days }: { days: Day[] }) {
  const cell = "py-1.5 text-right font-mono tabular-nums"

  return (
    <section className={cn(CARD, "flex flex-col overflow-hidden")}>
      <header className="flex flex-col gap-1 border-b border-divider p-4">
        <p className={cn(EYEBROW, "text-text-tertiary")}>Last {days.length} days · Fitbit</p>
        <h4>Food, sleep and steps</h4>
      </header>

      <div className="overflow-x-auto px-4 py-1.5">
        <table className="w-full text-caption">
          <thead>
            <tr className={cn(EYEBROW, "text-text-tertiary")}>
              <th className="py-1.5 text-left font-medium">Day</th>
              <th className="py-1.5 text-right font-medium">kcal</th>
              <th className="py-1.5 text-right font-medium">Protein</th>
              <th className="py-1.5 text-right font-medium">Sleep</th>
              <th className="py-1.5 text-right font-medium">Steps</th>
            </tr>
          </thead>
          <tbody>
            {/* Newest first, the way a log reads. */}
            {[...days].reverse().map((d) => (
              <tr key={d.date} className="border-t border-divider">
                <td className="py-1.5 text-muted-foreground">{d.isToday ? "Today" : d.label}</td>
                <td className={cell}>{d.calories?.toLocaleString("en-US") ?? "—"}</td>
                <td className={cell}>{d.protein == null ? "—" : `${d.protein} g`}</td>
                <td className={cell}>{d.sleepMinutes == null ? "—" : hours(d.sleepMinutes)}</td>
                <td className={cell}>{d.steps.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// A week of Fitbit data: one measure as bars, or all of it as a table.
export function HealthWeek({ metric, goal, days }: HealthWeekProps) {
  if (metric === "all") return <WeekTable days={days} />
  return <MetricChart metric={metric} goal={goal} days={days} />
}
