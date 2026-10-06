"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useSelectedLayoutSegment } from "next/navigation"
import {
  ChartNoAxesColumn,
  House,
  MessageCircleMore,
  Settings,
  Plus,
  Timer,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { WorkoutPickerDialog } from "@/app/components/mobile/WorkoutPickerDialog"
import { CoachChatDialog } from "@/app/components/shared/CoachChatDialog"
import { LibraryDialog } from "@/app/components/shared/LibraryDialog"
import type { LibrarySetup } from "@/lib/home"

// `useSelectedLayoutSegment` returns null at "/", so that's the home segment.
// Coach opens the chat modal in place rather than navigating to /coach.
const items = [
  { segment: null, href: "/", label: "Home", Icon: House },
  { segment: "progress", href: "/progress", label: "Progress", Icon: ChartNoAxesColumn },
  { segment: "coach", href: "/coach", label: "Coach", Icon: MessageCircleMore },
  { segment: "settings", href: "/settings", label: "Settings", Icon: Settings },
] as const

// Rendered bottom-up, so the first entry sits closest to the "+".
const actions = [
  { id: "track", label: "Track workout", Icon: Timer, variant: "primary" },
] as const

// Only the circle is the button, so the variant only styles the circle.
const variants = {
  primary: "bg-primary text-primary-foreground",
} as const

type BottomNavProps = {
  hideOnHome?: boolean
  // Set while a new user has no workout to track: "Track workout" then opens
  // the library on the step they're missing instead of the picker.
  setup?: LibrarySetup | null
}

export default function BottomNav({ hideOnHome, setup }: BottomNavProps) {
  const active = useSelectedLayoutSegment()
  const [open, setOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [coachOpen, setCoachOpen] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)

  // Close the action menu when the route changes (adjusting state during render
  // rather than in an effect, per the React docs).
  const [renderedAt, setRenderedAt] = useState(active)
  if (renderedAt !== active) {
    setRenderedAt(active)
    setOpen(false)
    setPickerOpen(false)
    setCoachOpen(false)
    setLibraryOpen(false)
  }

  // Escape closes it too.
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open])

  // The sign-in page has nowhere to navigate to yet.
  if (active === "login") return null
  if (hideOnHome && active === null) return null

  return (
    <>
      {/* Scrim: dismisses the menu, and dims the page behind it. */}
      <button
        type="button"
        tabIndex={open ? 0 : -1}
        aria-hidden={!open}
        aria-label="Close menu"
        onClick={() => setOpen(false)}
        className={cn(
          "fixed inset-0 z-40 bg-background/70 transition-opacity duration-200 md:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0"
        )}
      />

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card-dark pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {/* Action menu, stacked above the "+" and right-aligned. */}
        <ul
          className={cn(
            "absolute inset-x-4 bottom-full mb-5 flex flex-col-reverse items-end gap-4",
            !open && "pointer-events-none"
          )}
        >
          {actions.map(({ id, Icon, variant, ...action }, i) => {
            const blocked = id === "track" && setup
            const label = !blocked
              ? action.label
              : setup.step === "exercise"
                ? "Add exercises first"
                : "Create a workout first"

            return (
            <li
              key={id}
              className={cn(
                "transition-all duration-200 ease-out",
                open
                  ? "translate-y-0 opacity-100"
                  : "translate-y-3 opacity-0"
              )}
              style={{ transitionDelay: `${open ? i * 50 : 0}ms` }}
            >
              <div className="flex items-center gap-3">
                <span className="text-caption text-foreground">{label}</span>
                <button
                  type="button"
                  tabIndex={open ? 0 : -1}
                  aria-label={label}
                  onClick={() => {
                    setOpen(false)
                    if (blocked) setLibraryOpen(true)
                    else if (id === "track") setPickerOpen(true)
                  }}
                  className={cn(
                    "flex size-11 items-center justify-center rounded-full transition-colors",
                    variants[variant],
                    blocked && "opacity-50"
                  )}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </button>
              </div>
            </li>
            )
          })}
        </ul>

        {/* The "+" overlaps the bar's top edge, so it lives outside the grid. */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Close workout menu" : "Open workout menu"}
          className="absolute -top-5 left-1/2 z-10 flex size-14 -translate-x-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground ring-4 ring-background transition-colors"
        >
          <Plus
            className={cn(
              "size-7 transition-transform duration-200 ease-out",
              open && "rotate-[135deg]"
            )}
            aria-hidden="true"
          />
        </button>

        <ul className="grid grid-cols-5">
          {items.map(({ segment, href, label, Icon }, i) => {
            const className = cn(
              "flex h-14 w-full items-center justify-center transition-colors",
              active === segment || (segment === "coach" && coachOpen)
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            )

            return (
              <li
                key={href}
                // The "+" sits in the middle cell, so the third item skips over it.
                className={i === 2 ? "col-start-4" : undefined}
              >
                {segment === "coach" ? (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => {
                      setOpen(false)
                      setCoachOpen(true)
                    }}
                    className={className}
                  >
                    <Icon className="size-6" aria-hidden="true" />
                    <span className="sr-only">{label}</span>
                  </button>
                ) : (
                  <Link
                    href={href}
                    aria-current={active === segment ? "page" : undefined}
                    className={className}
                  >
                    <Icon className="size-6" aria-hidden="true" />
                    <span className="sr-only">{label}</span>
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      </nav>

      <WorkoutPickerDialog open={pickerOpen} onOpenChange={setPickerOpen} />
      <CoachChatDialog open={coachOpen} onOpenChange={setCoachOpen} />
      {setup && (
        <LibraryDialog
          open={libraryOpen}
          onOpenChange={setLibraryOpen}
          exercises={setup.exercises}
          workouts={setup.workouts}
          startOn={setup.step}
        />
      )}
    </>
  )
}
