"use client"

import { createPortal, useFormStatus } from "react-dom"
import { Dumbbell } from "lucide-react"

// Covers the page while the form it sits in is submitting. Must be rendered
// inside that <form>, since that's where useFormStatus reads from. Portalled to
// <body> so it still covers the page from inside a dialog, whose transform
// would otherwise pin a fixed element to the popup.
export function DumbbellLoader({ label = "Loading" }: { label?: string }) {
  const { pending } = useFormStatus()
  if (!pending) return null

  return createPortal(
    <div
      role="status"
      aria-label={label}
      className="fixed inset-0 z-60 flex items-center justify-center bg-bg-0"
    >
      {/* rotate-45 is the level resting pose, kept when motion is reduced. */}
      <Dumbbell
        aria-hidden="true"
        className="size-12 rotate-45 animate-dumbbell-flip text-primary motion-reduce:animate-none"
      />
    </div>,
    document.body,
  )
}
