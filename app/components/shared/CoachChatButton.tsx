"use client"

import { useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { CoachChatDialog } from "@/app/components/shared/CoachChatDialog"

type CoachChatButtonProps = {
  className?: string
  children: ReactNode
}

// A button that opens the coach chat modal — for server components like the
// desktop Navbar, which can't hold the open state themselves.
export function CoachChatButton({ className, children }: CoachChatButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button
        size="icon"
        aria-label="Coach"
        aria-haspopup="dialog"
        className={className}
        onClick={() => setOpen(true)}
      >
        {children}
      </Button>
      <CoachChatDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
