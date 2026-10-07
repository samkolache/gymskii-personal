import { Button } from "@/components/ui/button"
import { signOut } from "@/app/login/actions"

// Under the profile form: the Fitbit reconnect and the way out. A plain
// anchor, since /api/health/connect answers with a redirect to Google. A demo
// visitor has no account, so there's nothing to reconnect or sign out of —
// just the way back to the sign-in page.
export function AccountActions({ readOnly = false }: { readOnly?: boolean }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-3 border-t border-divider pt-4">
      {!readOnly && (
        <a
          href="/api/health/connect"
          className="text-caption text-primary underline underline-offset-4"
        >
          Reconnect Fitbit
        </a>
      )}
      <form action={signOut} className="ml-auto">
        <Button type="submit" variant="outline">
          {readOnly ? "Back to sign in" : "Sign out"}
        </Button>
      </form>
    </div>
  )
}
