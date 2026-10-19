"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { Dumbbell } from "lucide-react"
import { Button } from "@/components/ui/button"

const COUNTDOWN_SECONDS = 5

// Automatic reloads stop after this many in a row, so a failure that a reload
// doesn't fix can't loop forever. A minute without one starts the count over.
const MAX_AUTO_RELOADS = 3
const STREAK_WINDOW_MS = 60_000
const STORAGE_KEY = "gymskii_error_reloads"

function readStreak(): number {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null")
    if (saved && Date.now() - saved.at < STREAK_WINDOW_MS) return saved.count
  } catch {}
  return 0
}

function saveStreak(count: number) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ count, at: Date.now() }))
  } catch {}
}

const noSubscription = () => () => {}

// What error.tsx and global-error.tsx show. Most failures here are a first
// request that a reload fixes, so it counts down and reloads by itself.
export function ErrorScreen() {
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS)
  const autoReload = useSyncExternalStore(
    noSubscription,
    () => readStreak() < MAX_AUTO_RELOADS,
    () => true,
  )

  useEffect(() => {
    if (!autoReload) return

    if (secondsLeft === 0) {
      saveStreak(readStreak() + 1)
      window.location.reload()
      return
    }

    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [autoReload, secondsLeft])

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-bg-0 px-4 text-center">
      <Dumbbell aria-hidden="true" className="size-12 rotate-45 text-primary" />

      <div className="flex flex-col gap-2">
        <h1>Oops, something went wrong</h1>
        <p className="text-caption text-muted-foreground" role="status">
          {autoReload ? "Reloading in" : "Reloading didn't fix it. Give it a minute and try again."}
        </p>
      </div>

      {autoReload && (
        <p aria-hidden="true" className="font-mono text-pr text-foreground">
          {secondsLeft}
        </p>
      )}

      <Button size="lg" onClick={() => window.location.reload()}>
        Reload now
      </Button>
    </div>
  )
}
