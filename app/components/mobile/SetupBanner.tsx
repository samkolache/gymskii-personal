import Link from "next/link"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { buttonVariants } from "@/components/ui/button"
import { LibraryButton } from "@/app/components/shared/LibraryDialog"
import { getLibrarySetup, getSetupStep, type SetupStep } from "@/lib/home"
import { cn } from "@/lib/utils"

// Each sentence opens with its action, which is the part that's tappable.
const copy: Record<SetupStep, { action: string; rest: string }> = {
  exercise: { action: "Add exercises", rest: "to track your first workout." },
  workout: { action: "Create your first workout", rest: "to start tracking." },
  session: { action: "Start your first workout", rest: "to see your progress." },
}

// Sits in the sentence as text: dark on the yellow strip, underlined so it
// reads as the thing to tap.
const actionClass =
  "inline h-auto rounded-none border-0 p-0 align-baseline text-caption font-semibold text-warning-foreground underline underline-offset-2 hover:text-warning-foreground"

// The phone home screen's first-run prompt: a full-width strip across the top
// naming the one next step a new user has to take, until they've logged a
// session. Renders nothing after that.
export async function SetupBanner() {
  const step = await getSetupStep()
  if (!step) return null

  const library = await getLibrarySetup()
  // The first two steps open the library, so without its data there's no link.
  if (step !== "session" && !library) return null
  const { action, rest } = copy[step]

  return (
    <Alert className="rounded-none border-0 bg-warning px-4 py-2 text-warning-foreground">
      <AlertDescription className="text-caption text-warning-foreground">
        {library ? (
          <LibraryButton
            variant="link"
            className={actionClass}
            exercises={library.exercises}
            workouts={library.workouts}
            startOn={library.step}
          >
            {action}
          </LibraryButton>
        ) : (
          <Link href="/workout" className={cn(buttonVariants({ variant: "link" }), actionClass)}>
            {action}
          </Link>
        )}{" "}
        {rest}
      </AlertDescription>
    </Alert>
  )
}
