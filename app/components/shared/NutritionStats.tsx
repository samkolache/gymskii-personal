import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { getTodayNutrition } from "@/lib/health"
import type { Profile } from "@/lib/profile"
import { cn } from "@/lib/utils"

const RING_RADIUS = 52
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

// Where today's intake stands against a daily goal. `remaining` goes negative
// once the goal is passed; null when either side is unknown.
function against(eaten: number | undefined, goal: number | null | undefined) {
  if (eaten == null || goal == null) return { ratio: 0, remaining: null, over: false }
  return { ratio: Math.min(eaten / goal, 1), remaining: goal - eaten, over: eaten > goal }
}

// The goals come off the profile; any of them can be unset.
export async function NutritionStats({ profile }: { profile: Profile | null }) {
  const nutrition = await getTodayNutrition()
  const calories = against(nutrition?.calories, profile?.calorieGoal)

  // One chart color per macro, so the three bars read as separate series.
  const macros = [
    { label: "Carbs", color: "var(--macro-carbs)", eaten: nutrition?.carbs, goal: profile?.carbGoalG },
    { label: "Protein", color: "var(--macro-protein)", eaten: nutrition?.protein, goal: profile?.proteinGoalG },
    { label: "Fat", color: "var(--macro-fat)", eaten: nutrition?.fat, goal: profile?.fatGoalG },
  ].map((macro) => ({ ...macro, ...against(macro.eaten, macro.goal) }))

  return (
    <section>
      <Card className="h-full border border-border-subtle bg-bg-1 sheen-glass shadow-elev-1 inset-shadow-[0_1px_0_var(--border-highlight)] ring-0 [--card-spacing:--spacing(4)]">
        <CardContent className="flex flex-col gap-5">
          <span className="font-mono text-dash-eyebrow font-medium uppercase text-text-tertiary">Nutrition</span>

          <div className="flex items-center gap-6">
            <div className="relative flex size-32 shrink-0 items-center justify-center">
              <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90 overflow-visible" aria-hidden>
                {/* Glass track: lit from above, plus a rim highlight. The svg is rotated,
                    so its +x axis is the visual top. */}
                <defs>
                  <linearGradient id="calorie-ring-glass" gradientUnits="userSpaceOnUse" x1="120" y1="0" x2="0" y2="0">
                    <stop offset="0" stopColor="var(--bg-icon-lit)" />
                    <stop offset="0.5" stopColor="var(--bg-icon)" />
                  </linearGradient>
                  <linearGradient id="calorie-ring-rim" gradientUnits="userSpaceOnUse" x1="120" y1="0" x2="0" y2="0">
                    <stop offset="0" stopColor="var(--border-highlight)" />
                    <stop offset="0.5" stopColor="var(--border-highlight)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <circle cx="60" cy="60" r={RING_RADIUS} fill="none" strokeWidth="8" stroke="url(#calorie-ring-glass)" />
                <circle cx="60" cy="60" r={RING_RADIUS + 3.5} fill="none" strokeWidth="1" stroke="url(#calorie-ring-rim)" />
                <circle
                  cx="60"
                  cy="60"
                  r={RING_RADIUS}
                  fill="none"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={RING_CIRCUMFERENCE * (1 - calories.ratio)}
                  className={cn("progress-glow", calories.over ? "stroke-warning [--progress-color:var(--warning)]" : "stroke-primary")}
                />
              </svg>
              <div className="relative flex flex-col items-center">
                <span
                  className={cn(
                    "font-mono text-dash-kpi font-semibold",
                    calories.over ? "text-warning" : "text-foreground",
                  )}
                >
                  {calories.remaining == null ? "—" : Math.abs(calories.remaining).toLocaleString("en-US")}
                </span>
                <span className="text-dash-small text-muted-foreground">
                  {profile?.calorieGoal == null
                    ? "no goal set"
                    : calories.over
                      ? "cal over"
                      : "cal left"}
                </span>
              </div>
            </div>

            <dl className="flex min-w-0 flex-1 flex-col gap-3">
              <div className="flex flex-col gap-1">
                <dt className="text-dash-caption text-muted-foreground">Eaten</dt>
                <dd className="text-dash-body text-muted-foreground">
                  <span className="font-mono text-dash-h3 font-semibold text-foreground">
                    {nutrition?.calories.toLocaleString("en-US") ?? "—"}
                  </span>{" "}
                  cal
                </dd>
              </div>
              <div className="flex flex-col gap-1 border-t border-divider pt-3">
                <dt className="text-dash-caption text-muted-foreground">Daily goal</dt>
                <dd className="text-dash-body text-muted-foreground">
                  <span className="font-mono text-dash-h3 font-semibold text-foreground">
                    {profile?.calorieGoal?.toLocaleString("en-US") ?? "—"}
                  </span>{" "}
                  cal
                </dd>
              </div>
            </dl>
          </div>

          <div className="grid grid-cols-3 gap-4 md:gap-6">
            {macros.map(({ label, color, eaten, goal, ratio, over }) => (
              <Progress
                key={label}
                value={ratio * 100}
                aria-label={label}
                style={{ "--progress-color": color } as React.CSSProperties}
                className="flex-col gap-2 **:data-[slot=progress-track]:h-1.5"
              >
                <span className="order-first flex items-center gap-2 text-dash-body font-medium text-foreground">
                  <span aria-hidden className="size-2 rounded-xs bg-(--progress-color)" />
                  {label}
                </span>
                <span className="order-last whitespace-nowrap text-dash-small text-muted-foreground">
                  <span className={cn("font-mono", over ? "text-warning" : "text-foreground")}>
                    {eaten ?? "—"}
                  </span>
                  {goal == null ? "g" : ` / ${goal}g`}
                </span>
              </Progress>
            ))}
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
