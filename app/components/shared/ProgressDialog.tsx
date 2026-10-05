"use client"

import { useState, useTransition, type ComponentProps, type ReactNode } from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { ArrowLeft, ChevronRight, Trash2, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BestSetReadout } from "@/app/components/shared/BestSetReadout"
import { MuscleFilter } from "@/app/components/shared/MuscleFilter"
import { WorkoutExerciseRow } from "@/app/components/mobile/WorkoutExerciseRow"
import type { ExerciseRow } from "@/app/components/mobile/ExerciseListCard"
import type { MuscleGroup } from "@/lib/muscle-groups"
import type { SessionView } from "@/lib/workout-history"
import { deleteWorkoutSession } from "@/app/workout/actions"
import { cn } from "@/lib/utils"

type ProgressData = {
  // Newest first.
  sessions: SessionView[]
  exercises: ExerciseRow[]
  // The demo: history to read, nothing to delete.
  readOnly?: boolean
}

type ProgressDialogProps = ProgressData & {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const labelClass = "font-mono text-caption font-medium uppercase tracking-widest text-muted-foreground"

// Workout history and PRs. Picking a workout swaps the body for its detail,
// with a back arrow to the list. A sheet on a phone, a centered panel from
// sm up.
export function ProgressDialog({
  open,
  onOpenChange,
  sessions,
  exercises,
  readOnly = false,
}: ProgressDialogProps) {
  const [tab, setTab] = useState("workouts")
  const [sessionId, setSessionId] = useState<string | null>(null)

  const session = sessions.find((s) => s.id === sessionId)
  const prCount = exercises.filter((ex) => ex.best).length

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        // Reopen on the list, not on whichever workout was last viewed.
        if (next) setSessionId(null)
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-[70] bg-background/75 duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup className="fixed inset-x-0 top-8 bottom-0 z-[70] flex flex-col gap-5 rounded-t-2xl border border-border bg-bg-1 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-elev-1 outline-none duration-200 data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-8 data-closed:animate-out data-closed:fade-out-0 data-closed:slide-out-to-bottom-8 sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:h-[min(48rem,calc(100dvh-4rem))] sm:w-[calc(100%-4rem)] sm:max-w-3xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6">
          <div className="flex flex-none items-start gap-3">
            {session && (
              <Button
                variant="outline"
                size="icon"
                className="rounded-full"
                aria-label="Back to workouts"
                onClick={() => setSessionId(null)}
              >
                <ArrowLeft aria-hidden="true" />
              </Button>
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <DialogPrimitive.Title className="truncate text-h1">
                {session ? session.title : "Progress"}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-caption text-muted-foreground">
                {session ? session.date : "Sessions and personal records"}
              </DialogPrimitive.Description>
            </div>
            {session && session.prCount > 0 && (
              <Badge variant="pr" className="mt-1.5 w-auto">
                {session.prCount} PR
              </Badge>
            )}
            <DialogPrimitive.Close
              render={
                <Button variant="ghost" size="icon" className="rounded-full" aria-label="Close" />
              }
            >
              <X aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          {session ? (
            <SessionDetail
              session={session}
              onDeleted={readOnly ? undefined : () => setSessionId(null)}
            />
          ) : (
            <Tabs value={tab} onValueChange={setTab} className="min-h-0 flex-1 gap-5">
              <TabsList
                variant="line"
                className="w-full flex-none justify-start gap-6 border-b border-divider p-0 group-data-horizontal/tabs:h-auto"
              >
                <TabsTrigger value="workouts" className={tabClass}>
                  Workouts
                  <TabCount active={tab === "workouts"}>{sessions.length}</TabCount>
                </TabsTrigger>
                <TabsTrigger value="prs" className={tabClass}>
                  PRs
                  <TabCount active={tab === "prs"}>{prCount}</TabCount>
                </TabsTrigger>
              </TabsList>
              <TabsContent value="workouts" className="scroll-lane min-h-0 overflow-y-auto text-paragraph">
                <SessionList sessions={sessions} onSelect={setSessionId} />
              </TabsContent>
              <TabsContent value="prs" className="scroll-lane min-h-0 overflow-y-auto text-paragraph">
                <PrList exercises={exercises} />
              </TabsContent>
            </Tabs>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

// An underlined tab, sized to its label rather than stretched across the row.
const tabClass =
  "h-auto flex-none gap-2 rounded-none px-0 pb-3 text-paragraph after:bg-primary group-data-horizontal/tabs:after:-bottom-px"

type TabCountProps = {
  active: boolean
  children: ReactNode
}

function TabCount({ active, children }: TabCountProps) {
  return (
    <span
      className={cn(
        "rounded-full px-2 font-mono text-caption",
        active ? "bg-primary-subtle text-primary-text" : "bg-bg-2 text-muted-foreground",
      )}
    >
      {children}
    </span>
  )
}

type SessionListProps = {
  sessions: SessionView[]
  onSelect: (sessionId: string) => void
}

type Month = { label: string; short: string; sessions: SessionView[] }

function SessionList({ sessions, onSelect }: SessionListProps) {
  if (sessions.length === 0) {
    return (
      <p className="py-8 text-center text-caption text-muted-foreground">
        No workouts logged yet.
      </p>
    )
  }

  // Sessions arrive newest first, so months come out in order too.
  const months: Month[] = []
  for (const session of sessions) {
    const month = months.at(-1)
    if (month?.label === session.month) month.sessions.push(session)
    else months.push({ label: session.month, short: session.monthShort, sessions: [session] })
  }

  // The strip sums up the newest month that has anything logged.
  const latest = months[0]
  const stats = [
    { label: `Sessions · ${latest.short}`, value: String(latest.sessions.length) },
    { label: `PRs · ${latest.short}`, value: String(countPrs(latest.sessions)) },
    {
      label: "Time trained",
      value: formatMinutes(latest.sessions.reduce((sum, s) => sum + (s.durationMinutes ?? 0), 0)),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-3 divide-x divide-divider rounded-xl border border-divider">
        {stats.map((stat) => (
          <div key={stat.label} className="flex min-w-0 flex-col gap-1.5 px-3 py-4 sm:px-4">
            <dt className="truncate text-dash-caption text-muted-foreground sm:text-caption">{stat.label}</dt>
            <dd className="font-mono text-h2 font-semibold whitespace-nowrap sm:text-h1">{stat.value}</dd>
          </div>
        ))}
      </dl>

      {months.map((month) => {
        const prs = countPrs(month.sessions)
        return (
          <section key={month.label} className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className={labelClass}>{month.label}</h3>
              <span className="text-caption text-muted-foreground">
                {month.sessions.length} {month.sessions.length === 1 ? "session" : "sessions"} ·{" "}
                {prs} {prs === 1 ? "PR" : "PRs"}
              </span>
            </div>
            <ul className="flex flex-col gap-2">
              {month.sessions.map((session) => (
                <li key={session.id}>
                  <SessionRow session={session} onSelect={onSelect} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

type SessionRowProps = {
  session: SessionView
  onSelect: (sessionId: string) => void
}

function SessionRow({ session, onSelect }: SessionRowProps) {
  const { durationMinutes, prCount } = session

  return (
    <button
      type="button"
      onClick={() => onSelect(session.id)}
      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-3 text-left sm:gap-4 transition-colors outline-none hover:bg-bg-2 focus-visible:border-ring"
    >
      <span className="flex size-12 flex-col items-center justify-center rounded-lg bg-bg-chrome font-mono">
        <span className="text-dash-caption uppercase tracking-wider text-muted-foreground">
          {session.weekday}
        </span>
        <span className="text-heading-sm font-semibold">{session.dayOfMonth}</span>
      </span>

      <span className="flex min-w-0 flex-col gap-1">
        <span
          className={cn(
            "truncate text-card-title font-medium",
            session.isUntitled && "text-muted-foreground",
          )}
        >
          {session.isUntitled ? "Untitled workout" : session.title}
        </span>
        <span className="truncate text-caption text-muted-foreground">
          {/* The time waits for the detail view on a phone, where the row is narrow. */}
          <span className="max-sm:hidden">{session.time} · </span>
          {formatMinutes(durationMinutes)} · {session.exercises.length}{" "}
          {session.exercises.length === 1 ? "exercise" : "exercises"}
        </span>
      </span>

      <span className="flex items-center gap-3">
        {prCount > 0 && (
          <span className="rounded-full border border-primary-border bg-primary-subtle px-2.5 py-0.5 text-caption font-semibold whitespace-nowrap text-primary-text">
            {prCount} {prCount === 1 ? "PR" : "PRs"}
          </span>
        )}
        <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
      </span>
    </button>
  )
}

function countPrs(sessions: SessionView[]) {
  return sessions.reduce((sum, s) => sum + s.prCount, 0)
}

// "45 min" up to the hour, "1h 15m" past it.
function formatMinutes(minutes: number | null) {
  if (minutes === null) return "—"
  if (minutes <= 60) return `${minutes} min`
  const rest = minutes % 60
  return rest ? `${Math.floor(minutes / 60)}h ${rest}m` : `${minutes / 60}h`
}

type SessionDetailProps = {
  session: SessionView
  // Called once the workout is gone. Left out where it can't be deleted.
  onDeleted?: () => void
}

function SessionDetail({ session, onDeleted }: SessionDetailProps) {
  const stats = [
    { label: "Duration", value: session.duration },
    // Not setCount: the logger writes one set per exercise, so that tile just
    // restated the exercise count under a misleading label.
    { label: "Exercises", value: String(session.exercises.length) },
  ]

  return (
    <div className="scroll-lane flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
      <div className="grid grid-cols-2 gap-2.5">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col gap-1 rounded-xl border border-border bg-card px-3 py-2.5"
          >
            <span className="text-caption uppercase tracking-wider text-muted-foreground">
              {stat.label}
            </span>
            <span className="font-mono text-card-title">{stat.value}</span>
          </div>
        ))}
      </div>

      {session.notes && (
        <section className="flex flex-col gap-2">
          <h3 className={labelClass}>Notes</h3>
          <p className="rounded-xl border border-border bg-card px-3.5 py-3 text-caption whitespace-pre-line">
            {session.notes}
          </p>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className={labelClass}>Exercises</h3>
          <span className="text-caption text-muted-foreground">Top weight × reps</span>
        </div>
        {session.exercises.length === 0 ? (
          <p className="rounded-xl border border-border bg-card px-3.5 py-3 text-caption text-muted-foreground">
            No sets logged for this workout.
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {session.exercises.map((exercise) => (
              <WorkoutExerciseRow key={exercise.id} exercise={exercise} />
            ))}
          </div>
        )}
      </section>

      {onDeleted && <DeleteSession sessionId={session.id} onDeleted={onDeleted} />}
    </div>
  )
}

type DeleteSessionProps = {
  sessionId: string
  onDeleted: () => void
}

// Asks twice: the first button only swaps in the question.
function DeleteSession({ sessionId, onDeleted }: DeleteSessionProps) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startDelete] = useTransition()

  function remove() {
    setError(null)
    startDelete(async () => {
      try {
        const result = await deleteWorkoutSession(sessionId)
        if (result.ok) onDeleted()
        else setError(result.error)
      } catch {
        setError("Could not delete. Check your connection and try again.")
      }
    })
  }

  return (
    <section className="mt-auto flex flex-col gap-2 border-t border-divider pt-4">
      {confirming ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-caption text-muted-foreground">
            Delete this workout and its sets? This can&apos;t be undone.
          </p>
          <div className="flex flex-none gap-2">
            <Button variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={pending} onClick={remove}>
              {pending ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="destructive" className="self-center" onClick={() => setConfirming(true)}>
          <Trash2 aria-hidden="true" />
          Delete workout
        </Button>
      )}
      {error && <p className="text-caption text-danger">{error}</p>}
    </section>
  )
}

function PrList({ exercises }: { exercises: ExerciseRow[] }) {
  const [group, setGroup] = useState<MuscleGroup | null>(null)

  // Newest record first.
  const prs = exercises
    .flatMap((ex) => (ex.best ? [{ ...ex, best: ex.best }] : []))
    .sort((a, b) => b.best.achievedAt.localeCompare(a.best.achievedAt))

  if (prs.length === 0) {
    return <p className="py-8 text-center text-caption text-muted-foreground">No PRs yet.</p>
  }

  const shown = group ? prs.filter((ex) => ex.muscleGroup === group) : prs

  return (
    <div className="flex flex-col gap-3">
      <MuscleFilter rows={prs} value={group} onChange={setGroup} />
      <ul>
        {shown.map((ex) => (
          <li
            key={ex.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-divider py-4"
          >
            <div className="flex min-w-0 flex-col gap-1">
              <span className="truncate text-card-title font-medium">{ex.name}</span>
              <span className="truncate text-caption text-muted-foreground">
                {ex.muscleGroup} · {ex.equipment} · {ex.best.date}
              </span>
            </div>
            <BestSetReadout best={ex.best} className="text-card-title" />
          </li>
        ))}
      </ul>
    </div>
  )
}

type ProgressButtonProps = ProgressData & Omit<ComponentProps<typeof Button>, "onClick">

// A button that opens the progress modal — for server components like the
// desktop Navbar and the Recent Workout card, which can't hold the open state
// themselves.
export function ProgressButton({ sessions, exercises, readOnly, ...props }: ProgressButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button aria-haspopup="dialog" {...props} onClick={() => setOpen(true)} />
      <ProgressDialog
        open={open}
        onOpenChange={setOpen}
        sessions={sessions}
        exercises={exercises}
        readOnly={readOnly}
      />
    </>
  )
}
