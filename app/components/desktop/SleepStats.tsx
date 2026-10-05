import { Card, CardContent, CardDescription } from "@/components/ui/card"
import { getLastSleep, SLEEP_GOAL_MINUTES } from "@/lib/health"

// The timeline runs 10p–10a and widens by whole hours for a night that
// starts earlier or ends later. Times are measured from the noon before, so a
// night that crosses midnight stays in order.
const WINDOW_START = 10 * 60
const WINDOW_END = 22 * 60
const TICKS = 5

const sinceNoon = (clockMinutes: number) => (clockMinutes + 12 * 60) % (24 * 60)

// 600 -> "10p", 810 -> "1:30a".
function tickLabel(minutesSinceNoon: number): string {
  const clock = (minutesSinceNoon + 12 * 60) % (24 * 60)
  const hour = Math.floor(clock / 60)
  const minute = Math.round(clock % 60)
  const h = hour % 12 === 0 ? 12 : hour % 12
  return `${h}${minute ? `:${String(minute).padStart(2, "0")}` : ""}${hour < 12 ? "a" : "p"}`
}

export async function SleepStats() {
  const sleep = await getLastSleep()

  return (
    <section>
      <Card className="h-full border border-border-subtle bg-bg-1 sheen-glass shadow-elev-1 inset-shadow-[0_1px_0_var(--border-highlight)] ring-0 [--card-spacing:--spacing(4)]">
        {sleep ? <SleepBody sleep={sleep} /> : (
          <CardContent className="flex flex-col gap-4">
            <span className="font-mono text-dash-eyebrow font-medium uppercase text-text-tertiary">Sleep</span>
            <CardDescription className="text-dash-body">No sleep data</CardDescription>
          </CardContent>
        )}
      </Card>
    </section>
  )
}

function SleepBody({ sleep }: { sleep: NonNullable<Awaited<ReturnType<typeof getLastSleep>>> }) {
  const start = sinceNoon(sleep.bedtimeMinutes)
  // A wake time at or before bedtime on this axis means the night ran past noon.
  const end = Math.max(sinceNoon(sleep.wakeMinutes), start)

  const from = Math.min(WINDOW_START, Math.floor(start / 60) * 60)
  const to = Math.max(WINDOW_END, Math.ceil(end / 60) * 60)
  const span = to - from
  const ticks = Array.from({ length: TICKS }, (_, i) => from + (span * i) / (TICKS - 1))

  const stats = [
    { label: "Bedtime", value: sleep.bedtime },
    { label: "Fell asleep", value: `${sleep.minutesToFallAsleep} min` },
    { label: "Woke", value: sleep.wakeTime },
  ]

  return (
    <CardContent className="flex flex-col gap-4">
      <span className="font-mono text-dash-eyebrow font-medium uppercase text-text-tertiary">
        Sleep · {sleep.wokeToday ? "Last night" : "Last recorded"}
      </span>

      <p className="flex items-baseline gap-1 text-dash-h3 text-muted-foreground">
        <span className="font-mono text-dash-metric font-semibold text-foreground">
          {Math.floor(sleep.minutesAsleep / 60)}
        </span>
        h
        <span className="ml-1 font-mono text-dash-metric font-semibold text-foreground">
          {sleep.minutesAsleep % 60}
        </span>
        m
        <span className="ml-2 text-dash-body">of {SLEEP_GOAL_MINUTES / 60}h goal</span>
      </p>

      <div className="flex flex-col gap-2">
        <div
          role="img"
          aria-label={`Asleep from ${sleep.bedtime} to ${sleep.wakeTime}`}
          className="relative h-2.5 rounded-full track-glass"
        >
          <div
            className="progress-glow absolute inset-y-0"
            style={{
              left: `${((start - from) / span) * 100}%`,
              width: `${((end - start) / span) * 100}%`,
            }}
          >
            <div className="progress-streak size-full rounded-full" />
          </div>
        </div>
        <div className="flex justify-between font-mono text-dash-caption text-text-tertiary" aria-hidden>
          {ticks.map((tick) => (
            <span key={tick}>{tickLabel(tick)}</span>
          ))}
        </div>
      </div>

      <dl className="grid grid-cols-3 divide-x divide-divider rounded-lg bg-bg-panel">
        {stats.map(({ label, value }) => (
          <div key={label} className="flex flex-col gap-1 p-3">
            <dt className="text-dash-caption text-muted-foreground">{label}</dt>
            <dd className="font-mono text-dash-body font-medium text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </CardContent>
  )
}
