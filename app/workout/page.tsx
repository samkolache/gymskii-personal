import { BackButton } from "@/app/components/shared/BackButton"
import { WorkoutPickerList } from "@/app/components/mobile/WorkoutPickerList"
import { getWorkoutTemplates } from "@/lib/workouts"

// The picker as a page, for direct links. The + menu opens it as a modal.
export default async function StartWorkoutPage() {
  const workouts = await getWorkoutTemplates()

  return (
    // Full-screen, above the BottomNav (z-50), like the exercises page.
    <div className="fixed inset-0 z-[60] flex flex-col bg-background pt-[env(safe-area-inset-top)]">
      <header className="flex flex-none items-center gap-3 border-b border-border px-4 pt-5 pb-3.5">
        <BackButton fallbackHref="/" label="Back to home" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-caption uppercase tracking-wider text-text-tertiary">
            Your saved splits
          </span>
          <h1 className="truncate">Start a workout</h1>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <WorkoutPickerList workouts={workouts} />
      </div>
    </div>
  )
}
