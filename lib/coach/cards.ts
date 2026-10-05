import { dataUserId } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/muscle-groups"
import { getProfile, type Profile } from "@/lib/profile"
import { getHealthDays, SLEEP_GOAL_MINUTES, TIME_ZONE, type HealthDay } from "@/lib/health"
import {
  formatDuration,
  formatSessionDay,
  getRecentSessions,
  type WorkoutSession,
} from "@/lib/workout-history"
import { day, formatLoad, sessionDetail } from "@/lib/coach/snapshot"
import { routeComponents, type Route } from "@/lib/coach/router"
import { getMemory, type ChatMessage } from "@/lib/coach/store"
import type {
  CoachComponent,
  CompareRow,
  HealthMetric,
  NutritionDayProps,
  PrRow,
  TrendPoint,
} from "@/lib/coach/components"

// Server-only. Turns the router's picks into cards: the router says which
// card and for what, this reads the rows for it. Nothing on a card here is
// written by a model — the one card that is, the plan, comes from the
// show_plan tool in lib/coach/tools.ts.

// How far back the router and the session cards can see.
const SESSIONS = 20
// How many of those the router can pick between, and the list card shows.
const LISTED_SESSIONS = 8
// How much of the conversation the router reads to make sense of a follow-up.
const EARLIER_MESSAGES = 4
const EARLIER_MAX_CHARS = 400
const WINDOW_DAYS = 28
const HEALTH_DAYS = 7
const DAY_MS = 86_400_000

export type Card = {
  component: CoachComponent
  // What the card shows, as text, so the coach can talk about it without
  // looking it up again. Short where the snapshot already has the numbers.
  summary: string
}

export type Picked = {
  cards: Card[]
  // The question is asking for a workout to do — see cardsNote.
  wantsPlan: boolean
}

type CatalogRow = { id: string; name: string; counts_bodyweight: boolean }

// What the loaders share. The profile and Fitbit days are read at most once
// however many cards want them.
type Context = {
  exercises: CatalogRow[]
  sessions: WorkoutSession[]
  profile: () => Promise<Profile | null>
  health: () => Promise<HealthDay[] | null>
}

function once<T>(read: () => Promise<T>) {
  let result: Promise<T> | undefined
  return () => (result ??= read())
}

// The cards to show above the reply to `message`. Never throws: whatever goes
// wrong, the coach still answers, just without cards.
export async function pickCards(
  message: string,
  history: ChatMessage[],
  signal?: AbortSignal,
): Promise<Picked> {
  try {
    const [catalog, workouts, sessions] = await Promise.all([
      supabaseAdmin
        .from("exercises")
        .select("id, name, counts_bodyweight")
        .eq("user_id", await dataUserId())
        .order("name"),
      supabaseAdmin.from("workouts").select("name").eq("user_id", await dataUserId()).order("name"),
      getRecentSessions(SESSIONS),
    ])
    if (catalog.error) throw new Error(catalog.error.message)
    if (workouts.error) throw new Error(workouts.error.message)

    const context: Context = {
      exercises: catalog.data as CatalogRow[],
      sessions,
      profile: once(getProfile),
      health: once(() => getHealthDays(HEALTH_DAYS)),
    }

    const { routes, wantsPlan } = await routeComponents(
      {
        message,
        earlier: history.slice(-EARLIER_MESSAGES).map((m) => ({
          role: m.role,
          content: m.content.slice(0, EARLIER_MAX_CHARS),
        })),
        exercises: context.exercises.map((e) => e.name),
        sessions: sessions
          .slice(0, LISTED_SESSIONS)
          .map((s) => ({ id: s.id, day: day(s.performedAt), title: s.title })),
        workouts: workouts.data.map((w) => w.name),
      },
      signal,
    )

    // One card failing shouldn't take the others with it.
    const cards = await Promise.all(
      routes.map((route) =>
        Promise.resolve(load(route, context)).catch((error) => {
          console.warn(`Coach card ${route.name} failed:`, error instanceof Error ? error.message : error)
          return null
        }),
      ),
    )
    return { cards: cards.filter((card) => card !== null), wantsPlan }
  } catch (error) {
    console.warn("Coach cards failed:", error instanceof Error ? error.message : error)
    return { cards: [], wantsPlan: false }
  }
}

// null when there's nothing worth showing — the coach says so in text instead.
function load(route: Route, context: Context): Promise<Card | null> | Card | null {
  switch (route.name) {
    case "exercise_trend": {
      const exercise = context.exercises.find((e) => e.name === route.exercise)
      return exercise ? exerciseTrend(exercise, route.weeks) : null
    }
    case "session_card": {
      const session = context.sessions.find((s) => s.id === route.sessionId)
      return session ? sessionCard(session) : null
    }
    case "session_compare":
      return sessionCompare(route.workout, context.sessions)
    case "session_list":
      return sessionList(context.sessions)
    case "pr_table":
      return prTable(route.muscleGroup)
    case "muscle_coverage":
      return muscleCoverage()
    case "template_card":
      return templateCard(route.workout)
    case "stat_tiles":
      return statTiles(context)
    case "nutrition_day":
      return nutritionDay(route.day, context)
    case "health_week":
      return healthWeek(route.metric, context)
    case "profile_card":
      return profileCard(context)
    case "memory_card":
      return memoryCard()
  }
}

const shortDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: TIME_ZONE })

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`

// 437 -> "7h 17m", short enough for a tile.
const formatSleep = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`

// ---------------------------------------------------------------------------
// Training
// ---------------------------------------------------------------------------

type LiftRow = {
  weight_lb: string | number
  reps: number
  estimated_1rm: string | number
  performed_at: string
}

async function exerciseTrend(exercise: CatalogRow, weeks: number): Promise<Card | null> {
  const since = new Date(Date.now() - weeks * 7 * DAY_MS).toISOString()
  const { data, error } = await supabaseAdmin
    .from("logged_lifts")
    .select("weight_lb, reps, estimated_1rm, performed_at")
    .eq("user_id", await dataUserId())
    .eq("exercise_id", exercise.id)
    .gte("performed_at", since)
    .order("performed_at")

  if (error) throw new Error(error.message)

  // The best set of each day trained, oldest first.
  const best = new Map<string, LiftRow>()
  for (const lift of data as unknown as LiftRow[]) {
    const key = day(lift.performed_at)
    const current = best.get(key)
    if (!current || Number(lift.estimated_1rm) > Number(current.estimated_1rm)) best.set(key, lift)
  }

  // One point isn't a trend.
  if (best.size < 2) return null

  const points: TrendPoint[] = [...best.entries()].map(([date, lift]) => ({
    date,
    label: shortDay(lift.performed_at),
    oneRm: Math.round(Number(lift.estimated_1rm) * 10) / 10,
    top: `${formatLoad(Number(lift.weight_lb), exercise.counts_bodyweight)} × ${lift.reps}`,
  }))

  return {
    component: { name: "exercise_trend", props: { exercise: exercise.name, weeks, points } },
    summary: [
      `Chart: ${exercise.name}, best set per day over the last ${weeks} weeks, oldest first`,
      ...points.map((p) => `${p.date}: ${p.top} — est. 1RM ${p.oneRm} lb`),
    ].join("\n"),
  }
}

function sessionCard(session: WorkoutSession): Card {
  return {
    component: {
      name: "session_card",
      props: {
        id: session.id,
        title: session.title,
        day: formatSessionDay(session.performedAt),
        duration: formatDuration(session.durationMinutes),
        notes: session.notes,
        setCount: session.setCount,
        prCount: session.prCount,
        exercises: session.exercises,
      },
    },
    summary: `Workout card, every set:\n${sessionDetail(session)}`,
  }
}

// A top set reads "47.5 × 6", "+45 × 8" or "BW × 8".
function topSet(top: string) {
  const [load, reps] = top.split(" × ")
  return { weight: load === "BW" ? 0 : Number(load), reps: Number(reps) }
}

// The two most recent sessions of one saved workout, exercise by exercise.
function sessionCompare(workout: string, sessions: WorkoutSession[]): Card | null {
  const [current, previous] = sessions.filter((s) => !s.isUntitled && s.title === workout)
  if (!current || !previous) return null

  const before = new Map(previous.exercises.map((e) => [e.name, e.top]))
  const rows: CompareRow[] = current.exercises.map((e) => {
    const was = before.get(e.name) ?? null
    before.delete(e.name)
    if (!was) return { name: e.name, current: e.top, previous: null, direction: null }

    const [a, b] = [topSet(e.top), topSet(was)]
    const diff = a.weight - b.weight || a.reps - b.reps
    return {
      name: e.name,
      current: e.top,
      previous: was,
      direction: diff > 0 ? "up" : diff < 0 ? "down" : "same",
    }
  })
  // Done last time, skipped this time.
  for (const [name, top] of before) rows.push({ name, current: null, previous: top, direction: null })

  return {
    component: {
      name: "session_compare",
      props: {
        title: workout,
        currentDay: shortDay(current.performedAt),
        previousDay: shortDay(previous.performedAt),
        rows,
      },
    },
    summary: [
      `Comparison: ${workout} on ${day(current.performedAt)} against ${day(previous.performedAt)}, top set per exercise`,
      ...rows.map(
        (r) => `${r.name}: ${r.current ?? "not done"} vs ${r.previous ?? "not done"}${r.direction ? ` (${r.direction})` : ""}`,
      ),
    ].join("\n"),
  }
}

function sessionList(sessions: WorkoutSession[]): Card | null {
  const listed = sessions.slice(0, LISTED_SESSIONS)
  if (listed.length === 0) return null

  return {
    component: {
      name: "session_list",
      props: {
        sessions: listed.map((s) => ({
          id: s.id,
          title: s.title,
          day: formatSessionDay(s.performedAt),
          duration: formatDuration(s.durationMinutes),
          setCount: s.setCount,
          prCount: s.prCount,
          muscleGroups: MUSCLE_GROUPS.filter((g) => s.exercises.some((e) => e.muscleGroup === g)),
        })),
      },
    },
    summary: [
      `List: the last ${count(listed.length, "session")}, newest first`,
      ...listed.map((s) => `${day(s.performedAt)}: ${s.title}, ${count(s.setCount, "set")}, ${count(s.prCount, "PR")}`),
    ].join("\n"),
  }
}

type StatRow = {
  name: string
  muscle_group: MuscleGroup
  counts_bodyweight: boolean
  pr_weight_lb: string | number
  pr_reps: number
  pr_estimated_1rm: string | number
  pr_achieved_at: string
}

async function prTable(muscleGroup: MuscleGroup | null): Promise<Card | null> {
  let query = supabaseAdmin
    .from("exercise_stats")
    .select(
      "name, muscle_group, counts_bodyweight, pr_weight_lb, pr_reps, pr_estimated_1rm, pr_achieved_at",
    )
    .eq("user_id", await dataUserId())
    .not("pr_reps", "is", null)
    .order("name")

  if (muscleGroup) query = query.eq("muscle_group", muscleGroup)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const stats = data as unknown as StatRow[]
  if (stats.length === 0) return null

  const groups = MUSCLE_GROUPS.map((group) => ({
    muscleGroup: group,
    rows: stats
      .filter((r) => r.muscle_group === group)
      .map((r): PrRow => {
        const weight = Number(r.pr_weight_lb)
        // The same shape as a best set on the exercise list.
        const bodyweight = r.counts_bodyweight || weight === 0
        return {
          name: r.name,
          load: !bodyweight ? String(weight) : weight > 0 ? `+${weight}` : "BW",
          reps: r.pr_reps,
          oneRm: Number(r.pr_estimated_1rm),
          date: shortDay(r.pr_achieved_at),
        }
      }),
  })).filter((g) => g.rows.length > 0)

  return {
    component: { name: "pr_table", props: { muscleGroup, groups } },
    // The PRs themselves are already in the snapshot.
    summary: `PR table: ${muscleGroup ?? "every muscle group"}, each exercise's best set and est. 1RM`,
  }
}

// Sets per muscle group over the window, and how long since each was trained.
async function muscleCoverage(): Promise<Card | null> {
  const since = new Date(Date.now() - WINDOW_DAYS * DAY_MS).toISOString()

  const [stats, lifts] = await Promise.all([
    supabaseAdmin
      .from("exercise_stats")
      .select("muscle_group, latest_performed_at")
      .eq("user_id", await dataUserId()),
    supabaseAdmin
      .from("logged_lifts")
      .select("exercises ( muscle_group )")
      .eq("user_id", await dataUserId())
      .gte("performed_at", since),
  ])
  if (stats.error) throw new Error(stats.error.message)
  if (lifts.error) throw new Error(lifts.error.message)

  const latest = new Map<MuscleGroup, string | null>()
  for (const row of stats.data as { muscle_group: MuscleGroup; latest_performed_at: string | null }[]) {
    const current = latest.get(row.muscle_group) ?? null
    const candidate = row.latest_performed_at
    latest.set(row.muscle_group, candidate && (!current || candidate > current) ? candidate : current)
  }
  if (latest.size === 0) return null

  const sets = new Map<MuscleGroup, number>()
  for (const lift of lifts.data as unknown as { exercises: { muscle_group: MuscleGroup } }[]) {
    const group = lift.exercises.muscle_group
    sets.set(group, (sets.get(group) ?? 0) + 1)
  }

  const groups = MUSCLE_GROUPS.filter((g) => latest.has(g))
    .map((muscleGroup) => {
      const at = latest.get(muscleGroup)
      return {
        muscleGroup,
        sets: sets.get(muscleGroup) ?? 0,
        daysSince: at ? Math.floor((Date.now() - new Date(at).getTime()) / DAY_MS) : null,
      }
    })
    .sort((a, b) => b.sets - a.sets)

  return {
    component: { name: "muscle_coverage", props: { days: WINDOW_DAYS, groups } },
    summary: [
      `Chart: sets per muscle group over the last ${WINDOW_DAYS} days, and days since each was trained`,
      ...groups.map(
        (g) => `${g.muscleGroup}: ${count(g.sets, "set")}, ${g.daysSince == null ? "never trained" : `last trained ${count(g.daysSince, "day")} ago`}`,
      ),
    ].join("\n"),
  }
}

type TemplateRow = {
  name: string
  workout_exercises: {
    sort_order: number
    target_sets: number | null
    target_reps: number | null
    exercises: { name: string; muscle_group: MuscleGroup }
  }[]
}

async function templateCard(workout: string): Promise<Card | null> {
  const [template, logged] = await Promise.all([
    supabaseAdmin
      .from("workouts")
      .select(
        "name, workout_exercises ( sort_order, target_sets, target_reps, exercises ( name, muscle_group ) )",
      )
      .eq("user_id", await dataUserId())
      .eq("name", workout)
      .maybeSingle(),
    supabaseAdmin
      .from("exercise_stats")
      .select("name")
      .eq("user_id", await dataUserId())
      .not("latest_performed_at", "is", null),
  ])
  if (template.error) throw new Error(template.error.message)
  if (logged.error) throw new Error(logged.error.message)

  const row = template.data as unknown as TemplateRow | null
  if (!row || row.workout_exercises.length === 0) return null

  const done = new Set(logged.data.map((e) => e.name))
  const exercises = [...row.workout_exercises]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((e) => ({
      name: e.exercises.name,
      muscleGroup: e.exercises.muscle_group,
      target:
        e.target_sets && e.target_reps
          ? `${e.target_sets}×${e.target_reps}`
          : e.target_sets
            ? `${e.target_sets} sets`
            : null,
      logged: done.has(e.exercises.name),
    }))

  return {
    component: { name: "template_card", props: { name: row.name, exercises } },
    // The template itself is already in the snapshot.
    summary: `Saved workout card: ${row.name}, its exercises in order, with the never-logged ones marked`,
  }
}

async function statTiles(context: Context): Promise<Card> {
  const since = new Date(Date.now() - WINDOW_DAYS * DAY_MS).toISOString()
  const caption = `last ${WINDOW_DAYS} days`

  const [sessions, prs, health] = await Promise.all([
    supabaseAdmin
      .from("workout_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", await dataUserId())
      .gte("performed_at", since),
    supabaseAdmin
      .from("prs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", await dataUserId())
      .gte("achieved_at", since),
    context.health(),
  ])
  if (sessions.error) throw new Error(sessions.error.message)
  if (prs.error) throw new Error(prs.error.message)

  const tiles = [
    { label: "Sessions", value: String(sessions.count ?? 0), caption },
    { label: "PRs", value: String(prs.count ?? 0), caption },
  ]

  // Averages skip what's missing: nights with no sleep recorded, and today's
  // steps, which are still climbing.
  const nights = (health ?? []).flatMap((d) => (d.sleep ? [d.sleep.minutesAsleep] : []))
  const fullDays = (health ?? []).filter((d) => !d.isToday)
  const mean = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) / values.length)

  if (nights.length > 0) {
    tiles.push({ label: "Avg sleep", value: formatSleep(mean(nights)), caption: `last ${count(nights.length, "night")}` })
  }
  if (fullDays.length > 0) {
    tiles.push({
      label: "Avg steps",
      value: mean(fullDays.map((d) => d.steps)).toLocaleString("en-US"),
      caption: `last ${count(fullDays.length, "day")}`,
    })
  }

  return {
    component: { name: "stat_tiles", props: { tiles } },
    summary: `Stat tiles: ${tiles.map((t) => `${t.label} ${t.value} (${t.caption})`).join(", ")}`,
  }
}

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

const foodLogged = (d: HealthDay) =>
  d.nutrition.calories > 0 || d.nutrition.protein > 0 || d.nutrition.carbs > 0 || d.nutrition.fat > 0

async function nutritionDay(which: "today" | "yesterday", context: Context): Promise<Card | null> {
  const [health, profile] = await Promise.all([context.health(), context.profile()])
  const logged = health?.[which === "today" ? 0 : 1]
  if (!logged || !foodLogged(logged)) return null

  const n = logged.nutrition
  const rows: NutritionDayProps["rows"] = [
    { label: "Calories", eaten: n.calories, goal: profile?.calorieGoal ?? null, unit: "kcal" },
    { label: "Protein", eaten: n.protein, goal: profile?.proteinGoalG ?? null, unit: "g" },
    { label: "Carbs", eaten: n.carbs, goal: profile?.carbGoalG ?? null, unit: "g" },
    { label: "Fat", eaten: n.fat, goal: profile?.fatGoalG ?? null, unit: "g" },
  ]

  return {
    component: {
      name: "nutrition_day",
      props: { label: which === "today" ? "Today" : "Yesterday", isToday: logged.isToday, rows },
    },
    summary: `Nutrition card for ${logged.date}${logged.isToday ? " (today, still in progress)" : ""}: ${rows
      .map((r) => `${r.label} ${r.eaten}${r.goal == null ? "" : ` of ${r.goal}`} ${r.unit}`)
      .join(", ")}`,
  }
}

const METRIC_LABELS: Record<HealthMetric | "all", string> = {
  calories: "calories",
  protein: "protein",
  sleep: "sleep",
  steps: "steps",
  all: "food, sleep and steps",
}

async function healthWeek(metric: HealthMetric | "all", context: Context): Promise<Card | null> {
  const [health, profile] = await Promise.all([context.health(), context.profile()])
  if (!health) return null

  // Oldest first, the way a chart reads.
  const days = [...health].reverse().map((d) => ({
    date: d.date,
    label: new Date(`${d.date}T12:00:00Z`).toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    }),
    isToday: d.isToday,
    calories: foodLogged(d) ? d.nutrition.calories : null,
    protein: foodLogged(d) ? d.nutrition.protein : null,
    sleepMinutes: d.sleep?.minutesAsleep ?? null,
    steps: d.steps,
  }))

  // A chart of nothing isn't worth showing.
  if (metric === "calories" || metric === "protein") {
    if (days.every((d) => d[metric] == null)) return null
  }
  if (metric === "sleep" && days.every((d) => d.sleepMinutes == null)) return null

  const goal =
    metric === "calories"
      ? (profile?.calorieGoal ?? null)
      : metric === "protein"
        ? (profile?.proteinGoalG ?? null)
        : metric === "sleep"
          ? SLEEP_GOAL_MINUTES
          : null

  return {
    component: { name: "health_week", props: { metric, goal, days } },
    // The days themselves are already in the snapshot's Health section.
    summary: `Chart: ${METRIC_LABELS[metric]} for each of the last ${HEALTH_DAYS} days${goal == null ? "" : ", against the daily goal"}. Days with no food logged show as gaps.`,
  }
}

// ---------------------------------------------------------------------------
// About them
// ---------------------------------------------------------------------------

async function profileCard(context: Context): Promise<Card | null> {
  const profile = await context.profile()
  if (!profile) return null

  const set = (label: string, value: string | null) => (value == null ? [] : [{ label, value }])
  const unit = (value: number | null, suffix: string) => (value == null ? null : `${value} ${suffix}`)

  return {
    component: {
      name: "profile_card",
      props: {
        name: [profile.firstName, profile.lastName].filter(Boolean).join(" "),
        stats: [
          ...set("Age", profile.age == null ? null : String(profile.age)),
          ...set("Height", unit(profile.heightIn, "in")),
          ...set("Weight", unit(profile.weightLb, "lb")),
          ...set("Level", profile.fitnessLevel),
        ],
        goals: profile.mainGoals,
        targets: [
          ...set("Calories", unit(profile.calorieGoal, "kcal")),
          ...set("Protein", unit(profile.proteinGoalG, "g")),
          ...set("Carbs", unit(profile.carbGoalG, "g")),
          ...set("Fat", unit(profile.fatGoalG, "g")),
        ],
      },
    },
    // All of it is already in the snapshot's Profile section.
    summary: "Profile card: their stats, goals and daily calorie and macro targets",
  }
}

async function memoryCard(): Promise<Card | null> {
  const notes = (await getMemory())
    .split("\n")
    .map((line) => line.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)
  if (notes.length === 0) return null

  return {
    component: { name: "memory_card", props: { notes } },
    summary: "Memory card: everything in your memory about them, line by line",
  }
}

// ---------------------------------------------------------------------------
// What the coach is told
// ---------------------------------------------------------------------------

// Goes after the cached part of the system prompt, so it doesn't disturb it.
// null when there's nothing to say.
export function cardsNote({ cards, wantsPlan }: Picked): string | null {
  const parts: string[] = []

  if (cards.length > 0) {
    parts.push(
      "# Cards on screen",
      "The app is showing these cards directly above your reply. They can already see every number on them, so don't list those numbers back. Say what the cards show in a sentence, then what it means and what to do about it. Keep it to two or three short paragraphs, and don't look the same data up again.",
      "",
      cards.map((card) => card.summary).join("\n\n"),
    )
  }

  if (wantsPlan) {
    if (parts.length > 0) parts.push("")
    parts.push(
      "# Plan",
      "They're asking for something to do. Put the exercises in a show_plan call rather than writing the sets out, then explain the reasoning in a short paragraph or two.",
    )
  }

  return parts.length > 0 ? parts.join("\n") : null
}
