import { ChartNoAxesColumn, Dumbbell, Sparkles, User } from "lucide-react"
import { ThemeToggle } from "@/app/components/shared/ThemeToggle"
import { CoachChatButton } from "@/app/components/shared/CoachChatButton"
import { Logo } from "@/app/components/shared/Logo"
import { LibraryButton } from "@/app/components/shared/LibraryDialog"
import { ProgressButton } from "@/app/components/shared/ProgressDialog"
import { SettingsButton } from "@/app/components/shared/SettingsDialog"
import type { ExerciseRow } from "@/app/components/mobile/ExerciseListCard"
import type { ProfileForm } from "@/lib/profile"
import type { SessionView } from "@/lib/workout-history"
import type { LibraryWorkout } from "@/lib/workouts"

type NavbarProps = {
  exercises: ExerciseRow[]
  workouts: LibraryWorkout[]
  sessions: SessionView[]
  profile: ProfileForm | null
  // The demo: the progress modal shows history but can't delete from it.
  readOnly?: boolean
}

export function Navbar({ exercises, workouts, sessions, profile, readOnly }: NavbarProps) {
  const initial = profile?.firstName.trim().charAt(0).toUpperCase()

  return (
    <nav className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <Logo />
        <div className="flex items-center gap-3">
          <ThemeToggle className="size-10 shadow-none hover:bg-primary-hover hover:shadow-none rounded-full" />
          <div className="flex items-center gap-2">
            {/* <Button className="h-10 gap-2 pl-3 pr-4 hover:bg-primary-hover rounded-full">
              <LayoutDashboard className="size-4" />
              <span className="text-caption">DASHBOARD</span>
            </Button> */}
            <ProgressButton
              size="icon"
              aria-label="Progress"
              className="size-9 border-nav-outline bg-bg-chrome shadow-none hover:bg-bg-2 hover:shadow-none rounded-full"
              sessions={sessions}
              exercises={exercises}
              readOnly={readOnly}
            >
              <ChartNoAxesColumn className="size-3.5 text-nav-icon" />
            </ProgressButton>
            <LibraryButton
              size="icon"
              aria-label="Exercises and workouts"
              className="size-9 border-nav-outline bg-bg-chrome shadow-none hover:bg-bg-2 hover:shadow-none rounded-full"
              exercises={exercises}
              workouts={workouts}
            >
              <Dumbbell className="size-3.5 text-nav-icon" />
            </LibraryButton>
            <CoachChatButton className="size-9 border-nav-outline bg-bg-chrome shadow-none hover:bg-bg-2 hover:shadow-none rounded-full">
              <Sparkles className="size-3.5 text-nav-icon" />
            </CoachChatButton>
          </div>
        </div>
      </div>
      <SettingsButton
        size="icon"
        aria-label="Settings"
        className="size-10 rounded-full border-primary-border bg-primary-subtle text-paragraph font-semibold text-primary-text shadow-none hover:border-primary hover:bg-primary-subtle hover:shadow-none"
        profile={profile}
        readOnly={readOnly}
      >
        {initial || <User className="size-4" />}
      </SettingsButton>
    </nav>
  )
}
