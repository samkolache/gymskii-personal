import { Button } from "@/components/ui/button"
import { signOut } from "@/app/login/actions"
import { getViewer } from "@/lib/auth"

// Shown to a demo visitor, so it's clear whose data this is and why nothing
// saves. A full-width strip above the page on a phone, clear of the centred
// logo; from md up it floats top centre, in the gap in the desktop navbar.
export async function DemoBanner() {
  if ((await getViewer())?.kind !== "demo") return null

  return (
    <form
      action={signOut}
      className="flex items-center justify-between gap-2 border-b border-border bg-bg-chrome px-4 py-1.5 text-caption md:fixed md:top-3 md:left-1/2 md:z-[60] md:-translate-x-1/2 md:justify-start md:rounded-full md:border md:bg-bg-3 md:py-1 md:pr-1 md:pl-3 md:shadow-elev-3"
    >
      <span className="text-muted-foreground">Read-only demo</span>
      <Button type="submit" size="sm" className="rounded-full">
        Sign in
      </Button>
    </form>
  )
}
