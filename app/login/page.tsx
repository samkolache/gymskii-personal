import { Button } from "@/components/ui/button"
import { DumbbellLoader } from "@/app/components/shared/DumbbellLoader"
import { signInWithGoogle, viewDemo } from "./actions"

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const failed = "error" in (await searchParams)

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="flex w-full max-w-xs flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1>gymskii</h1>
          <p className="text-caption text-muted-foreground">
            Your lifts, and your Fitbit sleep, steps and food, in one place.
          </p>
        </div>

        <form action={signInWithGoogle} className="flex flex-col gap-3">
          <Button type="submit" size="lg">
            Continue with Google
          </Button>
          {failed && (
            <span className="text-caption text-danger">
              That didn&apos;t work. Try signing in again.
            </span>
          )}
        </form>

        <form
          action={viewDemo}
          className="flex flex-col items-start gap-1 border-t border-divider pt-4"
        >
          <span className="text-caption text-muted-foreground">Don&apos;t have a Fitbit account?</span>
          <Button type="submit" variant="link" className="h-auto p-0">
            See my live dashboard
          </Button>
          <DumbbellLoader label="Loading the dashboard" />
        </form>
      </div>
    </div>
  )
}
