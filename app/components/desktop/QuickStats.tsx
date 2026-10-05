import { Footprints, BicepsFlexed, Timer } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { getTodayActivity, formatSteps, formatActiveHours } from "@/lib/health"
import { getPrCountThisWeek } from "@/lib/home"

export async function QuickStats() {
  const [activity, prCount] = await Promise.all([getTodayActivity(), getPrCountThisWeek()])

  const stats = [
    { icon: Footprints, value: formatSteps(activity?.steps), label: "Steps" },
    { icon: BicepsFlexed, value: String(prCount), label: "PRs" },
    { icon: Timer, value: formatActiveHours(activity?.activeMinutes), label: "Active Time(H)" },
  ]

  return (
    <section>
      <Card className="h-full justify-center border border-border-subtle bg-bg-1 shadow-elev-1 ring-0 [--card-spacing:--spacing(4)]">
        <CardContent className="grid grid-cols-3 gap-4">
          {stats.map(({ icon: Icon, value, label }) => (
            <div key={label} className="flex flex-col items-center gap-2 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-bg-icon bg-grad-glass shadow-[inset_0_1px_0_var(--border-highlight)]">
                <Icon className="size-6 text-primary" />
              </div>
              <div className="flex flex-col">
                <span className="font-mono text-dash-kpi font-semibold text-foreground">{value}</span>
                <span className="text-dash-caption text-muted-foreground">{label}</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </section>
  )
}
