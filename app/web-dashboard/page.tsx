import { Greeting } from "@/app/components/shared/Greeting"
import { Navbar } from "@/app/components/desktop/Navbar"
// import { QuickStats } from "@/app/components/desktop/QuickStats"
import { SleepStats } from "@/app/components/desktop/SleepStats"
import { NutritionStats } from "@/app/components/shared/NutritionStats"
import { StepsStats } from "@/app/components/desktop/StepsStats"
import { RecentWorkout } from "@/app/components/shared/RecentWorkout"
import ExerciseProgressionChart from "@/app/components/shared/ExerciseProgressionChart"
import AiCoach from "@/app/components/shared/AiCoach"
import { toExerciseRow } from "@/app/components/mobile/ExerciseListCard"
import { getViewer } from "@/lib/auth"
import { getProgressions } from "@/lib/home"
import { loadInsights } from "@/lib/coach/insights"
import { getAllExercises } from "@/lib/exercises"
import { getRecentSessions, toSessionView } from "@/lib/workout-history"
import { getProfile, toProfileForm } from "@/lib/profile"
import { getWorkoutLibrary } from "@/lib/workouts"

export default async function WebDashboard() {
  const [viewer, progressions, insights, allExercises, allSessions, workouts, profile] = await Promise.all([
    getViewer(),
    getProgressions(),
    loadInsights(),
    getAllExercises(),
    getRecentSessions(),
    getWorkoutLibrary(),
    getProfile(),
  ])

  // Shaped for the library and progress modals, which are client components.
  const exercises = allExercises.map(toExerciseRow)
  const sessions = allSessions.map(toSessionView)
  const readOnly = viewer?.kind === "demo"

  return (
    <>
      {/* Below md there's no room for the dashboard, and the phone screens are
          only served to phones. */}
      <p className="pointer-events-none fixed inset-0 flex items-center justify-center px-6 text-center text-muted-foreground md:hidden">
        Please open this page on your phone to see the mobile version of my dashboard
      </p>
      {/* 1600px of content plus the side padding. Locked to the viewport from xl
          up, where the three columns fit; below that the page scrolls. */}
      <div className="mx-auto hidden w-full max-w-420 flex-col gap-5.5 px-6 pt-5 pb-7 md:flex lg:px-8 lg:pt-5.5 lg:pb-8 xl:h-dvh xl:gap-6.5 xl:overflow-hidden xl:px-10 xl:pt-6 xl:pb-9">
        <Navbar
          exercises={exercises}
          workouts={workouts}
          sessions={sessions}
          profile={profile && toProfileForm(profile)}
          readOnly={readOnly}
        />
        <div className="flex items-center justify-between gap-6">
          <Greeting firstName={profile?.firstName} />
          {/* <QuickStats /> */}
        </div>
        <div className="grid grid-cols-2 gap-4 xl:min-h-0 xl:flex-1 xl:grid-cols-3 xl:grid-rows-[minmax(0,1fr)] xl:gap-5">
          {/* 2 : 1 from xl up — a row grows past its share if its card needs the
              room. Below that Sleep keeps its own height and Nutrition takes the rest. */}
          <div className="grid min-h-0 grid-rows-[1fr_auto] gap-4 xl:grid-rows-[2fr_1fr] xl:gap-5">
            <NutritionStats profile={profile} />
            <SleepStats />
          </div>
          <div className="scroll-lane flex min-h-0 flex-col gap-4 overflow-y-auto xl:gap-5">
            <StepsStats />
            <ExerciseProgressionChart
              className="grow border border-border-subtle sheen-glass inset-shadow-[0_1px_0_var(--border-highlight)]"
              exercises={progressions.exercises}
              defaultExerciseId={progressions.defaultExerciseId}
            />
          </div>
          {/* A third column from xl up; below that, a full-width row of two. */}
          <div className="scroll-lane col-span-2 grid min-h-0 grid-cols-2 gap-4 overflow-y-auto xl:col-span-1 xl:flex xl:flex-col xl:gap-5">
            <RecentWorkout sessions={sessions} exercises={exercises} readOnly={readOnly} />
            <AiCoach
              insights={insights}
              className="spotlight-ai-glass shrink-0 rounded-xl border border-ai-border bg-bg-1 p-4 shadow-elev-1 inset-shadow-[0_1px_0_var(--border-highlight)]"
            />
          </div>
        </div>
      </div>
    </>
  )
}
