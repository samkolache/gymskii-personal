"use client"

import { useMemo, useSyncExternalStore } from "react"

// The workout being tracked, kept in localStorage so it outlives the tracker
// screen: leaving, refreshing or dropping offline all pick up where it was.
// It lives on this device only, and there is one at a time — it ends when the
// workout is completed or discarded.

export type Entry = { weight: string; reps: string }

export type ActiveWorkout = {
  // The /workout/<key> it belongs to: a saved workout's id, or EMPTY_WORKOUT.
  key: string
  title: string
  // Epoch ms. The clock is worked out from these, so it runs while away.
  startedAt: number
  pausedMs: number
  pausedAt: number | null
  // In order, including any added along the way.
  exerciseIds: string[]
  entries: Record<string, Entry>
  notes: string
}

export const EMPTY_WORKOUT = "empty"

const STORAGE_KEY = "gymskii.activeWorkout"
// `storage` only fires in other tabs, so this tab's writes announce themselves.
const CHANGE_EVENT = "gymskii:active-workout"

// Storage can be blocked or full; the tracker still works, it just won't resume.
function readRaw() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function writeActiveWorkout(workout: ActiveWorkout) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workout))
  } catch {}
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function clearActiveWorkout() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {}
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function parse(raw: string | null): ActiveWorkout | null {
  if (!raw) return null
  try {
    const w = JSON.parse(raw)
    const valid =
      typeof w?.key === "string" &&
      typeof w.title === "string" &&
      Number.isFinite(w.startedAt) &&
      Number.isFinite(w.pausedMs) &&
      Array.isArray(w.exerciseIds) &&
      typeof w.entries === "object" &&
      w.entries !== null &&
      typeof w.notes === "string"
    return valid ? (w as ActiveWorkout) : null
  } catch {
    return null
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

// null on the server and during hydration, as well as when nothing is active —
// pair it with useHydrated() where the two need telling apart.
export function useActiveWorkout(): ActiveWorkout | null {
  // The raw string is the snapshot: equal by value, so it's stable between writes.
  const raw = useSyncExternalStore(subscribe, readRaw, () => null)
  return useMemo(() => parse(raw), [raw])
}

const noop = () => () => {}

// false on the server and for the hydrating render, true after.
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  )
}

// A once-a-second clock. null on the server and during hydration, so a timer
// renders 00:00 there rather than mismatching.
let clockNow = 0
function subscribeClock(onTick: () => void) {
  clockNow = Date.now()
  const id = setInterval(() => {
    clockNow = Date.now()
    onTick()
  }, 1000)
  return () => clearInterval(id)
}
export function useNow() {
  return useSyncExternalStore(
    subscribeClock,
    () => clockNow,
    () => null,
  )
}

// Seconds trained: wall time since the start, less the time spent paused.
export function elapsedSeconds(
  { startedAt, pausedMs, pausedAt }: Pick<ActiveWorkout, "startedAt" | "pausedMs" | "pausedAt">,
  now: number | null,
) {
  if (now === null) return 0
  return Math.max(0, Math.floor(((pausedAt ?? now) - startedAt - pausedMs) / 1000))
}

// "02:37"; past an hour, "1:02:37".
export function formatClock(seconds: number) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const mmss = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
  return h > 0 ? `${h}:${mmss}` : mmss
}
