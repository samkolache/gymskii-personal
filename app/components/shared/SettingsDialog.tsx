"use client"

import { useState, type ComponentProps } from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AccountActions } from "@/app/components/shared/AccountActions"
import { ProfileFormFields } from "@/app/components/shared/ProfileFormFields"
import type { ProfileForm } from "@/lib/profile"

type SettingsData = {
  // null when the profile row was never seeded.
  profile: ProfileForm | null
  // The demo: no account to reconnect or sign out of.
  readOnly?: boolean
}

type SettingsDialogProps = SettingsData & {
  open: boolean
  onOpenChange: (open: boolean) => void
}

// The profile form from the mobile settings page. A sheet on a phone, a
// centered panel from sm up.
export function SettingsDialog({ open, onOpenChange, profile, readOnly }: SettingsDialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-[70] bg-background/75 duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup className="fixed inset-x-0 top-8 bottom-0 z-[70] flex flex-col gap-4 rounded-t-2xl border border-border bg-bg-1 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-elev-1 outline-none duration-200 data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-8 data-closed:animate-out data-closed:fade-out-0 data-closed:slide-out-to-bottom-8 sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-h-[calc(100dvh-4rem)] sm:w-[calc(100%-4rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-4">
          <div className="flex flex-none items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <DialogPrimitive.Title>Settings</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-caption text-muted-foreground">
                Your profile
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              render={
                <Button variant="ghost" size="icon" className="rounded-full" aria-label="Close" />
              }
            >
              <X aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          <div className="scroll-lane min-h-0 flex-1 overflow-y-auto">
            {profile ? (
              <ProfileFormFields profile={profile} />
            ) : (
              <p className="rounded-xl border border-border bg-card px-3.5 py-3 text-caption text-muted-foreground">
                No profile found for this account.
              </p>
            )}
            <AccountActions readOnly={readOnly} />
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

type SettingsButtonProps = SettingsData & Omit<ComponentProps<typeof Button>, "onClick">

// A button that opens the settings modal — for server components like the
// desktop Navbar, which can't hold the open state themselves.
export function SettingsButton({ profile, readOnly, ...props }: SettingsButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button aria-haspopup="dialog" {...props} onClick={() => setOpen(true)} />
      <SettingsDialog open={open} onOpenChange={setOpen} profile={profile} readOnly={readOnly} />
    </>
  )
}
