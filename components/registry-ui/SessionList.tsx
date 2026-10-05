import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { SessionListProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

// Recent workouts, newest first.
export function SessionList({ sessions }: SessionListProps) {
  return (
    <section className={cn(CARD, "flex flex-col overflow-hidden")}>
      <header className="flex flex-col gap-1 border-b border-divider p-4">
        <p className={cn(EYEBROW, "text-text-tertiary")}>Last {sessions.length}</p>
        <h4>Recent workouts</h4>
      </header>

      <ul>
        {sessions.map((session) => (
          <li
            key={session.id}
            className="flex items-center justify-between gap-3 border-t border-divider px-4 py-3 first:border-t-0"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-caption font-medium">{session.title}</span>
              <span className="truncate text-dash-caption text-text-tertiary">
                {session.day} · {session.duration} · {session.setCount}{" "}
                {session.setCount === 1 ? "set" : "sets"}
              </span>
            </div>
            {session.prCount > 0 && (
              <Badge variant="pr" className="w-auto">
                {session.prCount} {session.prCount === 1 ? "PR" : "PRs"}
              </Badge>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
