"use client"

import { useEffect, useRef, useState, type ComponentProps } from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { ArrowLeft, ChevronRight, Pencil, Plus, Search, Star, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { deleteExercise } from "@/app/exercises/actions"
import { BestSetReadout } from "@/app/components/shared/BestSetReadout"
import { ConfirmDelete } from "@/app/components/shared/ConfirmDelete"
import { MuscleFilter } from "@/app/components/shared/MuscleFilter"
import { ExerciseForm } from "@/app/components/shared/ExerciseForm"
import { cardCtaClass } from "@/app/components/shared/RecentWorkout"
import { WorkoutBuilder } from "@/app/components/shared/WorkoutBuilder"
import { WorkoutEditor } from "@/app/components/shared/WorkoutEditor"
import { useFavorites } from "@/app/components/shared/useFavorites"
import type { ExerciseRow } from "@/app/components/mobile/ExerciseListCard"
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/muscle-groups"
import type { LibraryWorkout } from "@/lib/workouts"
import { cn } from "@/lib/utils"
import { labelClass } from "./fieldStyles"

type LibraryData = {
  exercises: ExerciseRow[]
  workouts: LibraryWorkout[]
}

type LibraryDialogProps = LibraryData & {
  open: boolean
  onOpenChange: (open: boolean) => void
  // Opens on the new-exercise form or the new-workout builder rather than the
  // list — for the first-run prompts, which send a new user to their next step.
  startOn?: "exercise" | "workout"
}

// What the body shows: every exercise, the new-workout builder, or one saved
// workout by id. SPLITS is the phone's list of saved workouts — from sm up the
// rail lists them instead, so there it shows the exercises.
const ALL = "all"
const SPLITS = "splits"
const NEW = "new"

// Tailwind's sm. Only read in handlers, to pick where "back" lands.
const isPhoneWidth = () => !window.matchMedia("(min-width: 40rem)").matches

// Star, exercise, last trained, best set, edit, delete — shared by the header
// and the rows.
const rowClass =
  "grid grid-cols-[1.5rem_minmax(0,1fr)_4.5rem_7rem_1.75rem_1.75rem] items-center gap-4"

// The exercise and workout library. From sm up, a centered panel: a rail of
// "All exercises" plus each saved workout, and the selected one's exercises
// beside it. On a phone, a sheet: one filterable list of exercise cards, with
// the saved workouts behind an Exercises / Splits switch.
export function LibraryDialog({ open, onOpenChange, exercises, workouts, startOn }: LibraryDialogProps) {
  const [selected, setSelected] = useState(ALL)
  const [adding, setAdding] = useState(false)
  const [query, setQuery] = useState("")
  const [group, setGroup] = useState<MuscleGroup | null>(null)
  // The phone's "Starred" chip. It shares the chip row with the groups, so the
  // two are never on together.
  const [starred, setStarred] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  // Each open lands on `startOn` (adjusting state during render rather than in
  // an effect, per the React docs).
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (open && startOn) {
      setSelected(startOn === "workout" ? NEW : ALL)
      setAdding(startOn === "exercise")
    }
  }
  const { rows, toggleFavorite, favoriteError } = useFavorites(exercises)
  // The exercise being edited, or whose delete is waiting to be confirmed —
  // either opens under its row, one row at a time.
  const [rowAction, setRowAction] = useState<{ id: string; kind: "edit" | "delete" } | null>(null)
  const closeRow = () => setRowAction(null)

  const rowPanel = (ex: ExerciseRow) =>
    rowAction?.id !== ex.id ? null : rowAction.kind === "edit" ? (
      <ExerciseForm key={ex.id} exercise={ex} onClose={closeRow} className="col-span-full py-2" />
    ) : (
      <ConfirmDelete
        className="col-span-full"
        question={`Delete ${ex.name}? It comes out of any workout it's in.`}
        blocked={
          ex.lastPerformedAt ? `${ex.name} has logged sets, so it can't be deleted.` : undefined
        }
        action={() => deleteExercise(ex.id)}
        onCancel={closeRow}
        onDeleted={closeRow}
      />
    )

  // "/" jumps to the search field, unless it's being typed into a field.
  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement
      if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [open])

  // A selected id with no workout behind it falls back to the full list.
  const workout = workouts.find((w) => w.id === selected)
  const view = selected === NEW ? NEW : selected === SPLITS ? SPLITS : workout ? "workout" : ALL

  const needle = query.trim().toLowerCase()
  const matches = needle ? rows.filter((ex) => ex.name.toLowerCase().includes(needle)) : rows
  // Last trained first, never-trained last; the sort is stable, so ties keep
  // their catalog order.
  // A search can leave the picked group with no chip; fall back to "All".
  const activeGroup = matches.some((ex) => ex.muscleGroup === group) ? group : null
  const byLastTrained = (a: ExerciseRow, b: ExerciseRow) =>
    (b.lastPerformedAt ?? "").localeCompare(a.lastPerformedAt ?? "")
  const shown = matches
    .filter((ex) => !activeGroup || ex.muscleGroup === activeGroup)
    .sort(byLastTrained)

  // The phone's list: the same rows, with the Starred chip as one more filter.
  const favorites = matches.filter((ex) => ex.isFavorite)
  const cards = starred ? favorites.sort(byLastTrained) : shown
  const chips = MUSCLE_GROUPS.map((g) => ({
    group: g,
    count: matches.filter((ex) => ex.muscleGroup === g).length,
  })).filter((c) => c.count > 0)

  function filter(nextGroup: MuscleGroup | null, nextStarred = false) {
    setGroup(nextGroup)
    setStarred(nextStarred)
  }

  // Where leaving a workout lands: the splits list on a phone, else the rail's
  // "All exercises".
  const home = () => select(isPhoneWidth() ? SPLITS : ALL)

  function select(next: string) {
    setAdding(false)
    setSelected(next)
  }

  function search(next: string) {
    setQuery(next)
    // Search runs over every exercise, so show that list.
    if (view !== ALL) select(ALL)
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-[70] bg-background/75 duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup className="fixed inset-x-0 top-8 bottom-0 z-[70] flex flex-col overflow-hidden rounded-t-2xl border border-border bg-bg-1 pb-[env(safe-area-inset-bottom)] shadow-elev-1 outline-none duration-200 data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-8 data-closed:animate-out data-closed:fade-out-0 data-closed:slide-out-to-bottom-8 sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:h-[min(48rem,calc(100dvh-4rem))] sm:w-[calc(100%-4rem)] sm:max-w-5xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-0">
          <div className="flex flex-none flex-wrap items-center gap-3 border-b border-divider px-4 py-4 sm:px-6">
            {/* The counts sit above the title as an eyebrow on a phone. */}
            <div className="flex min-w-0 flex-1 flex-col-reverse gap-1 sm:flex-col">
              <DialogPrimitive.Title className="text-h1">Library</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-caption text-muted-foreground max-sm:uppercase max-sm:tracking-wider max-sm:text-text-tertiary">
                {rows.length} {rows.length === 1 ? "exercise" : "exercises"} · {workouts.length}{" "}
                <span className="sm:hidden">{workouts.length === 1 ? "split" : "splits"}</span>
                <span className="max-sm:hidden">{workouts.length === 1 ? "workout" : "workouts"}</span>
              </DialogPrimitive.Description>
            </div>
            <div className="relative order-last w-full sm:order-none sm:w-80">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder="Search exercises"
                aria-label="Search exercises"
                className="h-10 border-transparent bg-bg-chrome pr-9 pl-9 text-paragraph"
              />
              {!query && (
                <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded-sm bg-bg-2 px-1.5 font-mono text-caption text-muted-foreground sm:block">
                  /
                </kbd>
              )}
            </div>
            <DialogPrimitive.Close
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full max-sm:size-9 max-sm:bg-bg-2"
                  aria-label="Close"
                />
              }
            >
              <X aria-hidden="true" />
            </DialogPrimitive.Close>

            {/* Phone only — the rail does this job from sm up. */}
            <div className="order-last grid w-full grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1 sm:hidden">
              <SwitchItem label="Exercises" active={view === ALL} onClick={() => select(ALL)} />
              <SwitchItem label="Splits" active={view !== ALL} onClick={() => select(SPLITS)} />
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col sm:grid sm:grid-cols-[15rem_minmax(0,1fr)]">
            <nav
              aria-label="Library"
              className="hidden flex-none flex-col gap-1 overflow-y-auto border-r border-divider p-4 sm:flex"
            >
              <span className={cn(labelClass, "px-3 pt-2 pb-2")}>Exercises</span>
              <RailItem
                label="All exercises"
                count={rows.length}
                active={view === ALL || view === SPLITS}
                onClick={() => select(ALL)}
              />
              <span className={cn(labelClass, "px-3 pt-5 pb-2")}>Workouts</span>
              {workouts.map((w) => (
                <RailItem
                  key={w.id}
                  label={w.title}
                  count={w.exerciseIds.length}
                  active={workout?.id === w.id}
                  onClick={() => select(w.id)}
                />
              ))}
              <button
                type="button"
                aria-current={view === NEW ? "true" : undefined}
                onClick={() => select(NEW)}
                className={cn(
                  "flex flex-none items-center gap-2 rounded-lg border border-transparent px-3 py-2.5 text-left whitespace-nowrap transition-colors",
                  view === NEW
                    ? "text-primary-text"
                    : "text-muted-foreground hover:bg-bg-2 hover:text-foreground",
                )}
              >
                <Plus className="size-4" aria-hidden="true" />
                New workout
              </button>
            </nav>

            <div className="flex min-h-0 flex-1 flex-col">
              {(view === ALL || view === SPLITS) && (
                <div className="hidden min-h-0 flex-1 flex-col sm:flex">
                  <div className="flex flex-none flex-col gap-4 px-6 pt-5 pb-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="flex min-w-0 items-baseline gap-2.5">
                        <h3 className="truncate text-h2">All exercises</h3>
                        <span className="font-mono text-caption text-muted-foreground">
                          {shown.length}
                        </span>
                      </div>
                      <span className="flex-none text-caption text-muted-foreground">
                        Sorted by last trained
                      </span>
                    </div>
                    <MuscleFilter rows={matches} value={activeGroup} onChange={setGroup} />
                  </div>

                  <div
                    className={cn(
                      rowClass,
                      labelClass,
                      "flex-none border-y border-divider px-6 py-3",
                    )}
                  >
                    <span />
                    <span>Exercise</span>
                    <span>Last</span>
                    <span className="text-right">Best set</span>
                    <span />
                    <span />
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto px-6">
                    {favoriteError && (
                      <p className="py-2 text-caption text-danger">{favoriteError}</p>
                    )}
                    {shown.length === 0 && (
                      <p className="py-8 text-center text-caption text-muted-foreground">
                        {rows.length === 0
                          ? "No exercises yet — add your first one below."
                          : "No exercises match."}
                      </p>
                    )}
                    <ul className="py-2">
                      {shown.map((ex) => (
                        <li key={ex.id} className={cn(rowClass, "py-3")}>
                          <button
                            type="button"
                            aria-pressed={ex.isFavorite}
                            aria-label={`Favorite ${ex.name}`}
                            onClick={() => toggleFavorite(ex)}
                          >
                            <Star
                              className={cn(
                                "size-5",
                                ex.isFavorite ? "fill-warning text-warning" : "text-text-tertiary",
                              )}
                              aria-hidden="true"
                            />
                          </button>
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <span className="truncate text-card-title font-medium">{ex.name}</span>
                            <span className="truncate text-caption text-muted-foreground">
                              {ex.muscleGroup} · {ex.equipment}
                            </span>
                          </div>
                          <span className="text-caption whitespace-nowrap text-muted-foreground">
                            {ex.lastLabel}
                          </span>
                          <BestSetReadout best={ex.best} className="text-right" />
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${ex.name}`}
                            aria-expanded={rowAction?.id === ex.id && rowAction.kind === "edit"}
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() => setRowAction({ id: ex.id, kind: "edit" })}
                          >
                            <Pencil aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete ${ex.name}`}
                            className="text-muted-foreground hover:text-danger"
                            onClick={() => setRowAction({ id: ex.id, kind: "delete" })}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                          {rowPanel(ex)}
                        </li>
                      ))}
                    </ul>

                    {adding && <ExerciseForm onClose={() => setAdding(false)} className="py-4" />}
                  </div>

                  <div className="flex flex-none items-center justify-between gap-4 border-t border-divider px-6 py-4">
                    <span className="flex min-w-0 items-center gap-2 text-caption text-muted-foreground">
                      <Star className="size-3.5 flex-none fill-current" aria-hidden="true" />
                      <span className="truncate">Starred exercises show on the Progress page</span>
                    </span>
                    {!adding && (
                      <Button
                        className="h-11 flex-none rounded-xl px-5 text-paragraph font-semibold hover:bg-primary-hover"
                        onClick={() => setAdding(true)}
                      >
                        <Plus aria-hidden="true" />
                        Add exercise
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {view === ALL && (
                <div className="flex min-h-0 flex-1 flex-col bg-background sm:hidden">
                  <div
                    role="group"
                    aria-label="Filter exercises"
                    className="scrollbar-none flex flex-none gap-2 overflow-x-auto px-4 pt-4 pb-3"
                  >
                    <FilterChip
                      label="All"
                      count={matches.length}
                      active={!starred && !activeGroup}
                      onClick={() => filter(null)}
                    />
                    <FilterChip
                      label="Starred"
                      icon
                      count={favorites.length}
                      active={starred}
                      onClick={() => filter(null, true)}
                    />
                    {chips.map((c) => (
                      <FilterChip
                        key={c.group}
                        label={c.group}
                        count={c.count}
                        active={!starred && activeGroup === c.group}
                        onClick={() => filter(c.group)}
                      />
                    ))}
                  </div>

                  <div className="flex flex-none items-baseline justify-between gap-3 px-4 pb-2 label text-text-tertiary">
                    <span>
                      <span className="font-mono">{cards.length}</span> shown
                    </span>
                    <span>Last trained ↓</span>
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
                    {favoriteError && <p className="pb-2 text-caption text-danger">{favoriteError}</p>}
                    {cards.length === 0 && (
                      <p className="py-8 text-center text-caption text-muted-foreground">
                        {rows.length === 0
                          ? "No exercises yet — add your first one below."
                          : starred && favorites.length === 0
                            ? "Star an exercise to keep it here."
                            : "No exercises match."}
                      </p>
                    )}
                    <ul className="flex flex-col gap-2">
                      {cards.map((ex) => (
                        <li
                          key={ex.id}
                          className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-center gap-1 rounded-xl border border-border-subtle bg-card py-3 pr-1.5 pl-1.5"
                        >
                          <button
                            type="button"
                            aria-pressed={ex.isFavorite}
                            aria-label={`Favorite ${ex.name}`}
                            onClick={() => toggleFavorite(ex)}
                            className="flex size-10 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Star
                              className={cn(
                                "size-5",
                                ex.isFavorite ? "fill-warning text-warning" : "text-text-tertiary",
                              )}
                              aria-hidden="true"
                            />
                          </button>
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <span className="line-clamp-2 text-paragraph font-semibold">{ex.name}</span>
                            <span className="truncate text-caption text-muted-foreground">
                              {ex.muscleGroup} · {ex.equipment}
                            </span>
                          </div>
                          <div className="flex flex-col items-end gap-0.5">
                            <BestSetReadout best={ex.best} />
                            {ex.lastPerformedAt && (
                              <span className="text-small text-text-tertiary">{ex.lastLabel}</span>
                            )}
                          </div>
                          <button
                            type="button"
                            aria-label={`Edit ${ex.name}`}
                            aria-expanded={rowAction?.id === ex.id && rowAction.kind === "edit"}
                            onClick={() => setRowAction({ id: ex.id, kind: "edit" })}
                            className="flex size-10 items-center justify-center rounded-full text-text-tertiary outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Pencil className="size-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${ex.name}`}
                            onClick={() => setRowAction({ id: ex.id, kind: "delete" })}
                            className="flex size-10 items-center justify-center rounded-full text-text-tertiary outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                          {rowAction?.id === ex.id && (
                            <div className="col-span-full px-2">{rowPanel(ex)}</div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="max-h-[70%] flex-none overflow-y-auto border-t border-divider bg-bg-1 px-4 pt-3 pb-4">
                    {adding ? (
                      <ExerciseForm onClose={() => setAdding(false)} />
                    ) : (
                      <Button className={cardCtaClass} onClick={() => setAdding(true)}>
                        <Plus aria-hidden="true" />
                        <span className="text-caption font-semibold">Add exercise</span>
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {view === SPLITS && (
                <div className="min-h-0 flex-1 overflow-y-auto bg-background p-4 sm:hidden">
                  <ul className="flex flex-col gap-2">
                    {workouts.map((w) => (
                      <li key={w.id}>
                        <button
                          type="button"
                          onClick={() => select(w.id)}
                          className="flex w-full items-center gap-3 rounded-xl border border-border-subtle bg-card p-3.5 text-left outline-none focus-visible:border-ring"
                        >
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="truncate text-paragraph font-semibold">{w.title}</span>
                            <span className="text-caption text-muted-foreground">
                              <span className="font-mono">{w.exerciseIds.length}</span>{" "}
                              {w.exerciseIds.length === 1 ? "exercise" : "exercises"}
                            </span>
                          </span>
                          <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
                        </button>
                      </li>
                    ))}
                    <li>
                      <button
                        type="button"
                        onClick={() => select(NEW)}
                        className="flex h-14 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border text-paragraph text-muted-foreground outline-none focus-visible:border-ring"
                      >
                        <Plus className="size-4" aria-hidden="true" />
                        New split
                      </button>
                    </li>
                  </ul>
                </div>
              )}

              {view === "workout" && workout && (
                <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-6">
                  <div className="flex flex-none items-center gap-3">
                    <BackToSplits onClick={() => select(SPLITS)} />
                    <h3 className="truncate text-h2">{workout.title}</h3>
                  </div>
                  <div className="scroll-lane min-h-0 flex-1 overflow-y-auto">
                    {/* Keyed so the picker and any error reset between workouts. */}
                    <WorkoutEditor
                      key={workout.id}
                      workout={workout}
                      exercises={rows}
                      onDeleted={home}
                    />
                  </div>
                </div>
              )}

              {view === NEW && (
                <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 sm:p-6">
                  <BackToSplits onClick={() => select(SPLITS)} />
                  <WorkoutBuilder
                    exercises={rows}
                    onCancel={home}
                    onCreated={select}
                    footerClassName="border-t border-divider pt-3"
                  />
                </div>
              )}
            </div>
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

// One half of the phone's Exercises / Splits switch.
function SwitchItem({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-9 rounded-lg text-caption font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-surface-3 text-foreground" : "text-muted-foreground",
      )}
    >
      {label}
    </button>
  )
}

type FilterChipProps = {
  label: string
  count: number
  // Leads the label with a star, for the favorites chip.
  icon?: boolean
  active: boolean
  onClick: () => void
}

// A filter chip with how many rows it would leave.
function FilterChip({ label, count, icon, active, onClick }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex h-9 flex-none items-center gap-1.5 rounded-full border px-3.5 text-caption font-medium whitespace-nowrap transition-colors outline-none focus-visible:border-ring",
        active
          ? "border-transparent bg-bg-2 text-foreground"
          : "border-border text-muted-foreground",
      )}
    >
      {icon && <Star className="size-3.5 fill-current" aria-hidden="true" />}
      {label}
      <span
        className={cn(
          "font-mono text-small",
          active ? "text-muted-foreground" : "text-text-tertiary",
        )}
      >
        {count}
      </span>
    </button>
  )
}

// Phone only: a workout's way back to the splits list, where the rail isn't.
function BackToSplits({ onClick }: { onClick: () => void }) {
  return (
    <Button
      variant="outline"
      size="icon"
      className="flex-none rounded-full sm:hidden"
      aria-label="Back to splits"
      onClick={onClick}
    >
      <ArrowLeft aria-hidden="true" />
    </Button>
  )
}

type RailItemProps = {
  label: string
  count: number
  active: boolean
  onClick: () => void
}

function RailItem({ label, count, active, onClick }: RailItemProps) {
  return (
    <button
      type="button"
      aria-current={active ? "true" : undefined}
      onClick={onClick}
      className={cn(
        "flex flex-none items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left whitespace-nowrap transition-colors sm:whitespace-normal",
        active
          ? "border-primary-border bg-primary-subtle font-medium text-primary-text"
          : "border-transparent text-muted-foreground hover:bg-bg-2 hover:text-foreground",
      )}
    >
      <span className="min-w-0 truncate">{label}</span>
      <span className="flex-none font-mono text-caption">{count}</span>
    </button>
  )
}

type LibraryButtonProps = LibraryData &
  Pick<LibraryDialogProps, "startOn"> &
  Omit<ComponentProps<typeof Button>, "onClick">

// A button that opens the library modal — for server components like the
// desktop Navbar and the favorites card, which can't hold the open state
// themselves.
export function LibraryButton({ exercises, workouts, startOn, ...props }: LibraryButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button aria-haspopup="dialog" {...props} onClick={() => setOpen(true)} />
      <LibraryDialog
        open={open}
        onOpenChange={setOpen}
        exercises={exercises}
        workouts={workouts}
        startOn={startOn}
      />
    </>
  )
}
