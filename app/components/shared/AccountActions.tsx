import { Button } from "@/components/ui/button"
import { signOut } from "@/app/login/actions"

// Under the profile form: the Fitbit reconnect and the way out. A plain
// anchor, since /api/health/connect answers with a redirect to Google.
export function AccountActions() {
  return (
    <div className="mt-4 flex items-center justify-between gap-3 border-t border-divider pt-4">
      <a
        href="/api/health/connect"
        className="text-caption text-primary underline underline-offset-4"
      >
        Reconnect Fitbit
      </a>
      <form action={signOut}>
        <Button type="submit" variant="outline">
          Sign out
        </Button>
      </form>
    </div>
  )
}
