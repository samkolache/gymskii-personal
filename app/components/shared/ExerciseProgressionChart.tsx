"use client"

import { useState } from "react"
import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts"

import { cn } from "@/lib/utils"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

/* Recharts needs literal color strings, so read the tokens rather than re-typing hex. */
const ACCENT = "var(--primary)"
const BORDER = "var(--border)"
const GRID = "var(--chart-grid)"
const TEXT = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const TOOLTIP_BG = "var(--bg-3)"

// One bucket per week in the window, in order. `load` is the heaviest set of
// that week, or null for a week that wasn't trained — the window is emitted
// whole so the x-axis stays evenly spaced in time rather than collapsing gaps.
export type ProgressionPoint = {
  week: string
  load: number | null
}

export type ExerciseProgression = {
  id: string
  name: string
  points: ProgressionPoint[]
}

const chartConfig = {
  load: {
    label: "Top set",
    color: ACCENT,
  },
} satisfies ChartConfig

type DotRenderProps = {
  cx?: number
  cy?: number
  index?: number
  // Cloned in by recharts' `dot` prop; marks the newest trained week.
  latestIndex?: number
}

function ProgressionDot({ cx, cy, index, latestIndex }: DotRenderProps) {
  if (cx == null || cy == null) return null

  const isLatest = index === latestIndex

  return (
    <circle
      cx={cx}
      cy={cy}
      r={isLatest ? 4.5 : 3}
      fill={ACCENT}
      stroke={isLatest ? TEXT : "none"}
      strokeWidth={isLatest ? 1.5 : 0}
    />
  )
}

type TooltipRenderProps = {
  active?: boolean
  payload?: { payload: ProgressionPoint }[]
}

function ProgressionTooltip({ active, payload }: TooltipRenderProps) {
  const point = payload?.[0]?.payload
  if (!active || !point || point.load == null) return null

  return (
    <div
      className="rounded-lg border px-3 py-2 shadow-lg"
      style={{ backgroundColor: TOOLTIP_BG, borderColor: BORDER }}
    >
      <div className="font-sans text-[11px]" style={{ color: MUTED }}>
        {point.week}
      </div>
      <div
        className="font-mono text-[13px] font-medium tabular-nums"
        style={{ color: TEXT }}
      >
        {point.load} lbs
      </div>
    </div>
  )
}

export default function ExerciseProgressionChart({
  exercises,
  defaultExerciseId,
  className,
}: {
  // The whole catalog, each with its own series, so switching is instant.
  exercises: ExerciseProgression[]
  // null only when the catalog is empty — there's no subject to open on.
  defaultExerciseId: string | null
  className?: string
}) {
  const [selectedId, setSelectedId] = useState(defaultExerciseId)

  const selected = exercises.find((e) => e.id === selectedId)
  const points = selected?.points ?? []
  const trained = points.filter((p) => p.load != null)

  // The newest trained week carries the emphasised dot; -1 when there is none.
  const latestIndex = points.reduce((last, p, i) => (p.load == null ? last : i), -1)
  // The headline number: the top set from that week.
  const latestLoad = points[latestIndex]?.load ?? null

  // Two points is the minimum that draws a line worth reading. Below that the
  // y-axis would be a single flat rule, so say what's missing instead.
  const hasTrend = trained.length >= 2

  return (
    <Card className={cn("relative shrink-0 bg-bg-1 shadow-elev-1 ring-0", className)}>
      {/* Spotlight glow — sits behind the content, clipped to the card's radius. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-grad-spotlight"
      />

      <CardHeader className="relative">
        <CardDescription className="text-caption uppercase tracking-wider text-text-tertiary">
          Progression · Top set
        </CardDescription>
        <CardTitle className="flex items-baseline gap-1.5 text-h2 font-normal text-muted-foreground">
          <span className="font-mono text-pr font-semibold text-foreground">{latestLoad ?? "—"}</span>
          {latestLoad != null && "lbs"}
        </CardTitle>
        {exercises.length > 0 && (
          // On the dashboard the select drops under the readout when the card is narrow.
          <CardAction className="md:@max-[26.5rem]/card-header:col-start-1 md:@max-[26.5rem]/card-header:row-span-1 md:@max-[26.5rem]/card-header:row-start-3 md:@max-[26.5rem]/card-header:mt-2 md:@max-[26.5rem]/card-header:justify-self-start">
            <Select
              items={exercises.map((e) => ({ value: e.id, label: e.name }))}
              value={selectedId}
              onValueChange={(id) => id && setSelectedId(id)}
            >
              <SelectTrigger aria-label="Exercise" className="max-w-44 border-border-strong bg-bg-control">
                <SelectValue />
              </SelectTrigger>
              {/* About five rows tall, so it fits below the trigger instead of
                  flipping up, and wide enough to read a long name. */}
              <SelectContent
                align="end"
                alignItemWithTrigger={false}
                className="max-h-[min(10rem,var(--available-height))] w-auto max-w-72 min-w-(--anchor-width)"
              >
                {exercises.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardAction>
        )}
      </CardHeader>

      {/* 110px at rest; grows when the card is given a height to fill. */}
      <CardContent className="relative flex min-h-0 flex-1 flex-col">
        {hasTrend ? (
          // The chart fills this box absolutely: recharts sizes itself at 100%
          // height, which resolves to 0 against a box sized only by min-height.
          <div className="relative min-h-[110px] flex-1">
            <ChartContainer
              config={chartConfig}
              className="absolute inset-0 aspect-auto [&_.recharts-line-curve]:progress-glow"
            >
              <LineChart
                accessibilityLayer
                data={points}
                margin={{ top: 8, right: 8, bottom: 0, left: 8 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke={GRID}
                  strokeDasharray="4 4"
                />
                <XAxis
                  dataKey="week"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={10}
                  tick={{
                    fill: MUTED,
                    fontSize: 12,
                    fontFamily: "var(--font-sans)",
                  }}
                />
                <YAxis
                  hide
                  domain={[
                    (min: number) => min - 15,
                    (max: number) => max + 10,
                  ]}
                />
                <ChartTooltip
                  cursor={{ stroke: BORDER, strokeDasharray: "4 4" }}
                  content={<ProgressionTooltip />}
                />
                <Line
                  dataKey="load"
                  type="monotone"
                  // Untrained weeks are holes in the series, not zeroes.
                  connectNulls
                  stroke={ACCENT}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  dot={<ProgressionDot latestIndex={latestIndex} />}
                  activeDot={{
                    r: 4.5,
                    fill: ACCENT,
                    stroke: TEXT,
                    strokeWidth: 1.5,
                  }}
                />
              </LineChart>
            </ChartContainer>
          </div>
        ) : (
          <div className="flex min-h-[110px] flex-1 flex-col items-center justify-center gap-1 text-center">
            <span className="text-caption text-muted-foreground">
              {trained.length === 0
                ? "No sets logged in this window yet."
                : "One week logged — train it again to see a trend."}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
