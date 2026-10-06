import ExerciseProgressionChart from "@/app/components/shared/ExerciseProgressionChart"
import AiCoach from "@/app/components/shared/AiCoach"
import { Greeting } from "@/app/components/shared/Greeting"
import { Logo } from "@/app/components/shared/Logo"
import { SetupBanner } from "@/app/components/mobile/SetupBanner"
import { NutritionStats } from "@/app/components/shared/NutritionStats"
import WebDashboard from "@/app/web-dashboard/page"
import { isPhone } from "@/lib/device"
import { getProfile } from "@/lib/profile"
import { loadInsights } from "@/lib/coach/insights"
import { getProgressions } from "@/lib/home"

// The phone home screen. Tablets and desktops get the web dashboard at this
// same address instead.
export default async function Home() {
  if (!(await isPhone())) return <WebDashboard />

  const [profile, progressions, insights] = await Promise.all([
    getProfile(),
    getProgressions(),
    loadInsights(),
  ])

  return (
    <>
      <SetupBanner />
      <div className="flex flex-col gap-4 px-4 pt-4 pb-6">
        <div className="flex justify-center">
          <Logo />
        </div>

        <Greeting firstName={profile?.firstName} />

        <NutritionStats profile={profile} />

        {/* Same card surfaces as the web dashboard, stacked in one column. */}
        <ExerciseProgressionChart
          className="border border-border-subtle sheen-glass inset-shadow-[0_1px_0_var(--border-highlight)]"
          exercises={progressions.exercises}
          defaultExerciseId={progressions.defaultExerciseId}
        />

        <AiCoach
          insights={insights}
          className="spotlight-ai-glass rounded-xl border border-ai-border bg-bg-1 p-4 shadow-elev-1 inset-shadow-[0_1px_0_var(--border-highlight)]"
        />
      </div>
    </>
  )
}
