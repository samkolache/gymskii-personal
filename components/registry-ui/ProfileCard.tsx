import { cn } from "@/lib/utils"
import type { ProfileCardProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

function Facts({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-0.5">
          <dt className="text-dash-caption text-text-tertiary">{item.label}</dt>
          <dd className="font-mono text-caption font-semibold tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

// Who they are, what they're after, and their daily targets.
export function ProfileCard({ name, stats, goals, targets }: ProfileCardProps) {
  return (
    <section className={cn(CARD, "flex flex-col overflow-hidden")}>
      <header className="flex flex-col gap-1 border-b border-divider p-4">
        <p className={cn(EYEBROW, "text-text-tertiary")}>Profile</p>
        <h4 className="truncate">{name}</h4>
      </header>

      {stats.length > 0 && (
        <div className="p-4">
          <Facts items={stats} />
        </div>
      )}

      {goals.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-divider p-4">
          <p className={cn(EYEBROW, "text-text-tertiary")}>Goals</p>
          <ul className="flex flex-col gap-1.5 text-caption">
            {goals.map((goal) => (
              <li key={goal} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-primary" />
                {goal}
              </li>
            ))}
          </ul>
        </div>
      )}

      {targets.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-divider p-4">
          <p className={cn(EYEBROW, "text-text-tertiary")}>Daily targets</p>
          <Facts items={targets} />
        </div>
      )}
    </section>
  )
}
