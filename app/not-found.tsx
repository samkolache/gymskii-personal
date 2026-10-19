import Link from "next/link"
import { Dumbbell } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"

// Shown for an address that matches no route, and for a workout id that
// doesn't exist. Renders inside the root layout, so the nav stays on screen.
export default function NotFound() {
  return (
    // Fills the screen left over once the phone's bottom nav is taken out.
    <div className="flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] flex-col md:min-h-dvh items-center justify-center gap-6 px-4 text-center">
      <Dumbbell aria-hidden="true" className="size-12 rotate-45 text-primary" />

      <p className="font-mono text-pr text-foreground">404</p>

      <div className="flex flex-col gap-2">
        <h1>This page skipped leg day</h1>
        <p className="text-caption text-muted-foreground">
          There&apos;s nothing at this address. It may have been moved or deleted.
        </p>
      </div>

      <Link href="/" className={buttonVariants({ size: "lg" })}>
        Back to home
      </Link>
    </div>
  )
}
