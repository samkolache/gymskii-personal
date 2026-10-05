"use client"

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CoachChat } from "@/app/components/shared/CoachChat"

type CoachChatDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

// A sheet rising from the bottom on a phone, a centered panel from sm up. The
// chat unmounts on close, so each open starts a new one.
export function CoachChatDialog({ open, onOpenChange }: CoachChatDialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-[70] bg-background/75 duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup className="fixed inset-x-0 top-8 bottom-0 z-[70] flex flex-col overflow-hidden rounded-t-2xl border border-border bg-bg-0 pb-[env(safe-area-inset-bottom)] shadow-elev-3 outline-none duration-200 data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-8 data-closed:animate-out data-closed:fade-out-0 data-closed:slide-out-to-bottom-8 sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:h-[min(42rem,calc(100dvh-4rem))] sm:w-full sm:max-w-xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-0">
          <CoachChat
            className="flex-1"
            title={
              <DialogPrimitive.Title className="text-heading-sm">AI Coach</DialogPrimitive.Title>
            }
            actions={
              <DialogPrimitive.Close
                render={
                  <Button variant="ghost" size="icon" className="rounded-full" aria-label="Close" />
                }
              >
                <X aria-hidden="true" />
              </DialogPrimitive.Close>
            }
          />
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
