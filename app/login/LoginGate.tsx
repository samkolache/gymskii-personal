"use client"

import { useFormStatus } from "react-dom"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { DumbbellLoader } from "@/app/components/shared/DumbbellLoader"
import { signInWithGoogle, viewDemo } from "./actions"

// Signing in only works for Google test users with a Fitbit, so "Continue with
// Google" stops here first and points everyone else at the demo.
export function LoginGate() {
  return (
    <Dialog>
      <DialogTrigger render={<Button size="lg" />}>Continue with Google</DialogTrigger>
      <DialogContent className="bg-bg-3 shadow-elev-3">
        <DialogHeader>
          <DialogTitle className="text-card-title font-semibold">
            This is my personal dashboard
          </DialogTitle>
          <DialogDescription className="text-paragraph">
            Signing in needs a Google account I&apos;ve added as a test user, with Google Health
            (Fitbit) data on it. If you want to see my live dashboard, use the button below.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="bg-transparent">
          <form action={signInWithGoogle} className="flex">
            <PendingButton variant="outline" pendingLabel="Redirecting…">
              Continue to login
            </PendingButton>
          </form>
          <form action={viewDemo} className="flex">
            <PendingButton pendingLabel="Loading…">View my live dashboard</PendingButton>
            <DumbbellLoader label="Loading the dashboard" />
          </form>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PendingButton({
  variant,
  pendingLabel,
  children,
}: {
  variant?: "outline"
  pendingLabel: string
  children: React.ReactNode
}) {
  const { pending } = useFormStatus()

  return (
    <Button type="submit" variant={variant} disabled={pending} className="w-full">
      {pending ? pendingLabel : children}
    </Button>
  )
}
