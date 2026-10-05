"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Check, Flag, Pause, Play, Plus } from "lucide-react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { saveWorkout, type LoggedSet } from "@/app/workout/actions"
import {
  EMPTY_WORKOUT,
  clearActiveWorkout,
  elapsedSeconds,
  formatClock,
  useActiveWorkout,
  useHydrated,
  useNow,
  writeActiveWorkout,
  type ActiveWorkout,
  type Entry,
} from "@/app/components/mobile/activeWorkout"
import type { TrackableExercise, WorkoutPlan } from "@/lib/workouts"
import { cn } from "@/lib/utils"

type Saved = { sessionId: string; prCount: number; elapsed: number; logged: number }

function formatBest(ex: TrackableExercise) {
  if (!ex.pr) return "No PR yet"
  const { weightLb, reps } = ex.pr
  const load = ex.countsBodyweight ? (weightLb > 0 ? `+${weightLb} lb` : "BW") : `${weightLb} lb`
  return `Best ${load} × ${reps}`
}

// Parses a row's inputs into a set, and checks it against the exercise's PR.
function scoreEntry(ex: TrackableExercise, entry: Entry | undefined, bodyweightLb: number | null) {
  const reps = Number.parseInt(entry?.reps ?? "", 10)
  // Bodyweight moves count as logged with no added load.
  const weight = entry?.weight ? Number(entry.weight) : ex.countsBodyweight ? 0 : Number.NaN

  const valid =
    Number.isFinite(weight) && weight >= 0 && weight <= 9999.99 && reps >= 1 && reps <= 200
  if (!valid) return { set: null, isPr: false }

  // Same Epley score as logged_lifts.estimated_1rm, so this agrees with the
  // PR trigger. No PR yet means the first set is one.
  const load = weight + (ex.countsBodyweight ? (bodyweightLb ?? 0) : 0)
  const estimated1rm = (load * (30 + reps)) / 30
  const set: LoggedSet = { exerciseId: ex.id, weightLb: weight, reps }
  return { set, isPr: !ex.pr || estimated1rm > ex.pr.estimated1rm }
}

const cleanWeight = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1")
const cleanReps = (v: string) => v.replace(/\D/g, "")

const labelClass = "text-caption uppercase tracking-wider text-text-tertiary"
// Exercise, weight, reps, done — shared by the column header and the rows.
const rowClass = "grid grid-cols-[minmax(0,1fr)_4.5rem_3.75rem_2.75rem] items-center gap-2 px-4"

const screenClass = "fixed inset-0 z-[60] flex flex-col bg-background pt-[env(safe-area-inset-top)]"

// The tracker for one workout. What's typed is kept on the device as it goes
// (see activeWorkout.ts), so this screen can be left and come back to; only
// completing or discarding ends it.
export function WorkoutTracker({ plan }: { plan: WorkoutPlan }) {
  const key = plan.workoutId ?? EMPTY_WORKOUT
  const hydrated = useHydrated()
  const active = useActiveWorkout()

  // The server can't see what's stored, so the session waits for the browser.
  if (!hydrated) return <div className={screenClass} />

  // One workout at a time: another one in progress has to be settled first.
  if (active && active.key !== key) {
    return (
      <div className={cn(screenClass, "items-center justify-center px-6")}>
        <div className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-border bg-bg-1 p-5 text-center shadow-elev-1">
          <div className="flex flex-col gap-1">
            <h1 className="text-card-title">{active.title} is still in progress</h1>
            <p className="text-caption text-muted-foreground">
              Resume it, or discard it to start {plan.title}.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Link
              href={`/workout/${active.key}`}
              replace
              className={cn(buttonVariants(), "h-11 rounded-xl text-paragraph hover:bg-primary-hover")}
            >
              Resume {active.title}
            </Link>
            <Button
              variant="outline"
              className="h-11 rounded-xl text-paragraph text-danger"
              onClick={clearActiveWorkout}
            >
              Discard it and start this one
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Mounted once, so `resume` only seeds it; from then on it does the writing.
  return <TrackerSession plan={plan} workoutKey={key} resume={active} />
}

type TrackerSessionProps = {
  plan: WorkoutPlan
  workoutKey: string
  // What was stored for this workout when the screen opened, if anything.
  resume: ActiveWorkout | null
}

function TrackerSession({ plan, workoutKey, resume }: TrackerSessionProps) {
  const router = useRouter()
  const now = useNow()

  const [startedAt] = useState(() => resume?.startedAt ?? Date.now())
  const [pausedMs, setPausedMs] = useState(resume?.pausedMs ?? 0)
  const [pausedAt, setPausedAt] = useState<number | null>(resume?.pausedAt ?? null)

  // Stored ids are looked up afresh, so PRs are current; one deleted since drops out.
  const [exercises, setExercises] = useState(() =>
    resume
      ? resume.exerciseIds.flatMap((id) => plan.catalog.find((c) => c.id === id) ?? [])
      : plan.exercises,
  )
  const [entries, setEntries] = useState<Record<string, Entry>>(resume?.entries ?? {})
  const [notes, setNotes] = useState(resume?.notes ?? "")

  const [saving, startSaving] = useTransition()
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState<Saved | null>(null)

  // Set once the workout is saved or discarded, so nothing writes it back.
  const ended = useRef(false)

  useEffect(() => {
    if (ended.current) return
    writeActiveWorkout({
      key: workoutKey,
      title: plan.title,
      startedAt,
      pausedMs,
      pausedAt,
      exerciseIds: exercises.map((e) => e.id),
      entries,
      notes,
    })
  }, [workoutKey, plan.title, startedAt, pausedMs, pausedAt, exercises, entries, notes])

  const elapsed = elapsedSeconds({ startedAt, pausedMs, pausedAt }, now)

  const rows = exercises.map((ex) => ({
    ex,
    entry: entries[ex.id],
    ...scoreEntry(ex, entries[ex.id], plan.bodyweightLb),
  }))
  const sets = rows.flatMap((r) => (r.set ? [r.set] : []))
  const prCount = rows.filter((r) => r.set && r.isPr).length

  const addable = plan.catalog.filter((c) => !exercises.some((e) => e.id === c.id))

  function setEntry(id: string, field: keyof Entry, value: string) {
    setEntries((all) => ({
      ...all,
      [id]: { ...(all[id] ?? { weight: "", reps: "" }), [field]: value },
    }))
  }

  // The check on a row. On a logged row it clears the numbers; otherwise it
  // fills whatever is blank from the best set, so "same again" is one tap.
  function toggleDone(ex: TrackableExercise, logged: boolean) {
    const { pr } = ex
    setEntries((all) => {
      if (logged || !pr) {
        const rest = { ...all }
        delete rest[ex.id]
        return rest
      }
      const entry = all[ex.id]
      // An unloaded bodyweight best leaves the weight blank, which logs as BW.
      const bestWeight = ex.countsBodyweight && pr.weightLb === 0 ? "" : String(pr.weightLb)
      return {
        ...all,
        [ex.id]: { weight: entry?.weight || bestWeight, reps: entry?.reps || String(pr.reps) },
      }
    })
  }

  function togglePause() {
    if (pausedAt === null) {
      setPausedAt(Date.now())
    } else {
      setPausedMs((ms) => ms + Date.now() - pausedAt)
      setPausedAt(null)
    }
  }

  // Leaving keeps the workout going; it's picked back up from the bar or the picker.
  function leave() {
    if (window.history.length > 1) router.back()
    else router.push("/")
  }

  function discard() {
    if (!window.confirm("Discard this workout? Nothing from it will be saved.")) return
    ended.current = true
    clearActiveWorkout()
    leave()
  }

  function complete() {
    setSaveError(null)
    startSaving(async () => {
      try {
        const result = await saveWorkout({
          workoutId: plan.workoutId,
          startedAt: new Date(startedAt).toISOString(),
          durationSeconds: elapsed,
          notes,
          sets,
        })
        if (!result.ok) {
          setSaveError(result.error)
          return
        }
        ended.current = true
        clearActiveWorkout()
        // Stop the clock at the saved time.
        setPausedAt((at) => at ?? Date.now())
        setSaved({
          sessionId: result.sessionId,
          prCount: result.prCount,
          elapsed,
          logged: sets.length,
        })
      } catch {
        setSaveError("Could not save. Check your connection and try again.")
      }
    })
  }

  const paused = pausedAt !== null

  return (
    // Full-screen, above the BottomNav (z-50), like the exercises page.
    <div className={screenClass}>
      <header className="flex flex-none flex-col gap-4 border-b border-border bg-grad-depth px-4 pt-4 pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon-lg"
            className="flex-none rounded-full"
            aria-label="Leave workout"
            onClick={leave}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className={labelClass}>In progress</span>
            <h1 className="truncate text-card-title">{plan.title}</h1>
          </div>
          <button
            type="button"
            onClick={togglePause}
            aria-pressed={paused}
            className={cn(
              "flex h-10 flex-none items-center gap-1.5 rounded-full border px-3.5 text-caption font-semibold transition-colors outline-none focus-visible:border-ring",
              paused
                ? "border-transparent bg-primary text-primary-foreground"
                : "border-primary-border bg-primary-subtle text-primary-text",
            )}
          >
            {paused ? (
              <Play className="size-4" aria-hidden="true" />
            ) : (
              <Pause className="size-4" aria-hidden="true" />
            )}
            {paused ? "Resume" : "Pause"}
          </button>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className={cn(
                "size-2.5 flex-none rounded-full",
                paused ? "bg-border" : "bg-success ring-4 ring-success/20",
              )}
            />
            <span
              role="timer"
              aria-label="Elapsed time"
              className="font-mono text-pr font-semibold tabular-nums"
            >
              {formatClock(elapsed)}
            </span>
          </div>
          <div className="flex flex-col items-end pb-1.5">
            <span
              aria-label={`${sets.length} of ${exercises.length} logged`}
              className="font-mono text-card-title text-muted-foreground"
            >
              <span className="font-semibold text-primary-text">{sets.length}</span> / {exercises.length}
            </span>
            <span className="text-caption text-text-tertiary">
              {prCount === 0 ? "No PRs yet" : `${prCount} new ${prCount === 1 ? "PR" : "PRs"}`}
            </span>
          </div>
        </div>

        {/* Fills as rows are logged; a dot at rest, so the track reads as a bar. */}
        <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full track-glass">
          <div
            className="h-full min-w-1.5 rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${exercises.length ? (sets.length / exercises.length) * 100 : 0}%` }}
          />
        </div>
      </header>

      <div className={cn(rowClass, "flex-none border-b border-border bg-card-dark py-2.5", labelClass)}>
        <span>Exercise</span>
        <span className="text-center">LB</span>
        <span className="text-center">Reps</span>
        <span />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {exercises.length === 0 && (
          <p className="px-4 pt-5 text-caption text-muted-foreground">
            No exercises yet. Add one below.
          </p>
        )}

        <ul className="py-2">
          {rows.map(({ ex, entry, set, isPr }) => {
            const logged = set !== null
            const beat = logged && isPr
            const inputClass = (filled: boolean) =>
              cn(
                "h-12 w-full min-w-0 rounded-xl border bg-surface-2 px-2 text-center font-mono text-paragraph text-foreground outline-none transition-colors placeholder:text-text-tertiary focus-visible:border-ring",
                beat ? "border-success bg-success/10" : filled ? "border-primary" : "border-border",
              )

            return (
              <li key={ex.id} className={cn(rowClass, "py-2")}>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium">{ex.name}</span>
                    {beat && <Badge variant="success-pr">PR</Badge>}
                  </div>
                  <span className="truncate text-caption text-text-tertiary">{formatBest(ex)}</span>
                </div>
                <input
                  aria-label={`${ex.name} weight`}
                  inputMode="decimal"
                  maxLength={7}
                  value={entry?.weight ?? ""}
                  placeholder={
                    ex.pr ? String(ex.pr.weightLb || (ex.countsBodyweight ? "BW" : 0)) : "–"
                  }
                  onChange={(e) => setEntry(ex.id, "weight", cleanWeight(e.target.value))}
                  className={inputClass(!!entry?.weight)}
                />
                <input
                  aria-label={`${ex.name} reps`}
                  inputMode="numeric"
                  maxLength={3}
                  value={entry?.reps ?? ""}
                  placeholder={ex.pr ? String(ex.pr.reps) : "–"}
                  onChange={(e) => setEntry(ex.id, "reps", cleanReps(e.target.value))}
                  className={inputClass(!!entry?.reps)}
                />
                <button
                  type="button"
                  aria-pressed={logged}
                  aria-label={logged ? `Clear ${ex.name}` : `Log ${ex.name} at your best set`}
                  // Nothing to copy in before the first PR; typing logs the row.
                  disabled={!logged && !ex.pr}
                  onClick={() => toggleDone(ex, logged)}
                  className={cn(
                    "flex size-11 items-center justify-center rounded-full border transition-colors outline-none focus-visible:border-ring disabled:opacity-40",
                    beat
                      ? "border-transparent bg-success text-success-foreground"
                      : logged
                        ? "border-transparent bg-primary text-primary-foreground"
                        : "border-border bg-card text-text-tertiary",
                  )}
                >
                  <Check className="size-5" aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>

        <div className="flex flex-col gap-5 px-4 pt-2 pb-6">
          {addable.length > 0 && (
            // The native picker, laid invisibly over a button drawn to match.
            <div className="relative">
              <select
                aria-label="Add exercise"
                value=""
                onChange={(e) => {
                  const ex = addable.find((c) => c.id === e.target.value)
                  if (ex) setExercises((list) => [...list, ex])
                }}
                className="peer absolute inset-0 size-full cursor-pointer opacity-0"
              >
                <option value="" disabled>
                  Add exercise
                </option>
                {addable.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.muscleGroup}
                  </option>
                ))}
              </select>
              <div
                aria-hidden="true"
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-border text-paragraph text-muted-foreground peer-focus-visible:border-ring"
              >
                <Plus className="size-4" />
                Add exercise
              </div>
            </div>
          )}

          <label className="flex flex-col gap-2">
            <span className={labelClass}>Workout notes</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={2000}
              placeholder="How did it feel? Anything to remember for next time."
              className="min-h-24 w-full resize-y rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-caption text-foreground outline-none placeholder:text-text-tertiary focus-visible:border-ring"
            />
          </label>

          <button
            type="button"
            onClick={discard}
            className="self-center rounded-lg px-3 py-2 text-caption text-danger outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Discard workout
          </button>
        </div>
      </div>

      <footer className="flex flex-none flex-col gap-2 border-t border-border bg-background px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        {saveError && <p className="text-caption text-danger">{saveError}</p>}
        <Button
          onClick={complete}
          disabled={sets.length === 0 || saving || saved !== null}
          className="h-14 w-full rounded-2xl text-paragraph font-semibold hover:bg-primary-hover active:bg-primary-active disabled:border-border disabled:bg-card disabled:text-muted-foreground disabled:opacity-100"
        >
          {saving ? "Saving…" : "Complete workout"}
          <Flag aria-hidden="true" />
        </Button>
      </footer>

      <DialogPrimitive.Root open={saved !== null} disablePointerDismissal>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-[70] bg-background/80 duration-150 data-open:animate-in data-open:fade-in-0" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-[70] flex w-[calc(100%-3rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl border border-border bg-bg-1 p-5 text-center shadow-elev-1 outline-none duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95">
            <DialogPrimitive.Title>Workout saved</DialogPrimitive.Title>
            {saved && (
              <DialogPrimitive.Description className="text-caption text-muted-foreground">
                <span className="font-mono">{formatClock(saved.elapsed)}</span> · {saved.logged} of{" "}
                {exercises.length} exercises logged ·{" "}
                {saved.prCount === 0
                  ? "no new PRs"
                  : `${saved.prCount} new ${saved.prCount === 1 ? "PR" : "PRs"}`}
              </DialogPrimitive.Description>
            )}
            <div className="flex flex-col gap-2">
              <Link
                href="/"
                replace
                className={cn(buttonVariants(), "h-11 rounded-xl text-paragraph hover:bg-primary-hover")}
              >
                Back to home
              </Link>
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  )
}
