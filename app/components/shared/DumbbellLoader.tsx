"use client"

import { useFormStatus } from "react-dom"
import { Dumbbell } from "lucide-react"

// Covers the page while the form it sits in is submitting. Must be rendered
// inside that <form>, since that's where useFormStatus reads from.
export function DumbbellLoader({ label = "Loading" }: { label?: string }) {
  const { pending } = useFormStatus()
  if (!pending) return null

  return (
    <div
      role="status"
      aria-label={label}
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg-0"
    >
      {/* rotate-45 is the level resting pose, kept when motion is reduced. */}
      <Dumbbell
        aria-hidden="true"
        className="size-12 rotate-45 animate-dumbbell-flip text-primary motion-reduce:animate-none"
      />
    </div>
  )
}
