import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { StepsChart } from "@/app/components/desktop/StepsChart"
import { getWeekSteps } from "@/lib/health"

export async function StepsStats() {
  const week = await getWeekSteps()

  return (
    <section>
      <Card className="border border-border-subtle bg-bg-1 sheen-glass shadow-elev-1 inset-shadow-[0_1px_0_var(--border-highlight)] ring-0 [--card-spacing:--spacing(4)]">
        <CardHeader>
          <CardTitle className="flex flex-col gap-1">
            <span className="font-mono text-dash-eyebrow font-medium uppercase text-text-tertiary">
              Steps · Today
            </span>
            <span className="font-mono text-dash-metric font-semibold text-foreground">
              {week ? week.today.toLocaleString("en-US") : "—"}
            </span>
          </CardTitle>
          {week && (
            <CardDescription className="text-dash-body">
              You&apos;re walking more than you usually do by this point.
            </CardDescription>
          )}
        </CardHeader>
        {week ? (
          <CardContent>
            <div className="border-t border-divider pt-4">
              <StepsChart days={week.days} />
            </div>
          </CardContent>
        ) : (
          <CardContent>
            <CardDescription className="text-dash-body">No step data</CardDescription>
          </CardContent>
        )}
      </Card>
    </section>
  )
}
