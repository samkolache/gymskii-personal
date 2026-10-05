import { TIME_ZONE } from "@/lib/health"
import { getPrCountThisWeek } from "@/lib/home"

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

export async function Greeting({ firstName }: { firstName?: string }) {
  const prCount = await getPrCountThisWeek()

  // Read the clock after the fetch — awaiting the query is what opts this
  // render into request time. Same zone as the health data.
  const now = new Date()
  const date = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: TIME_ZONE,
  }).format(now)
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: TIME_ZONE }).format(now),
  )

  return (
    <header className="flex flex-col gap-1">
      <span className="font-mono text-dash-eyebrow font-medium uppercase text-text-tertiary">{date}</span>
      <h1 className="text-dash-display">
        {greetingFor(hour)}
        {firstName && `, ${firstName}`}
      </h1>
      <p className="text-dash-lead text-muted-foreground">
        You have broken <span className="font-mono text-foreground">{prCount}</span>{" "}
        {prCount === 1 ? "PR" : "PRs"} this week.
      </p>
    </header>
  )
}
