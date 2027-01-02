import { dataUserId } from "@/lib/auth"
import { askJev, hasJevKey, type CardPick } from "@/lib/chat/jev"
import type { ChatMessage } from "@/lib/chat/types"
import type { CoachComponent, CompareRow, HealthMetric } from "@/lib/coach/components"
import { day, formatLoad } from "@/lib/coach/snapshot"
import { getMemory } from "@/lib/coach/store"
import { getHealthDays, SLEEP_GOAL_MINUTES, TIME_ZONE, type HealthDay } from "@/lib/health"
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/muscle-groups"
import { getProfile, type Profile } from "@/lib/profile"
import { supabaseAdmin } from "@/lib/supabase/server"
import {
  formatDuration,
  formatSessionDay,
  getRecentSessions,
  type WorkoutSession,
} from "@/lib/workout-history"

const LOAD_TIMEOUT_MS = 4000
const EARLIER_MESSAGES = 4
const EARLIER_MAX_CHARS = 400
const SESSIONS_LOADED = 20
const SESSIONS_LISTED = 8
const WINDOW_DAYS = 28
const HEALTH_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000

type Exercise = { id: string; name: string; counts_bodyweight: boolean }

type CardData = {
  exercises: Exercise[]
  workouts: string[]
  sessions: WorkoutSession[]
  getProfile: () => Promise<Profile | null>
  getHealth: () => Promise<HealthDay[] | null>
}

type Card = CoachComponent | null

export async function pickCards(
  message: string,
  history: ChatMessage[],
  signal: AbortSignal,
): Promise<CoachComponent[]> {
  if (!hasJevKey()) return []

  try {
    const data = await withTimeout(loadCardData())
    const picks = await askJev(
      {
        message,
        earlier: history.slice(-EARLIER_MESSAGES).map(({ role, content }) => ({
          role,
          content: content.slice(0, EARLIER_MAX_CHARS),
        })),
        exercises: data.exercises.map((exercise) => exercise.name),
        workouts: data.workouts,
        sessions: data.sessions
          .slice(0, SESSIONS_LISTED)
          .map(({ id, title, performedAt }) => ({ id, title, day: day(performedAt) })),
      },
      signal,
    )
    const cards = await Promise.all(picks.map((pick) => loadCardOrNull(pick, data)))
    return cards.filter((card) => card !== null)
  } catch (error) {
    if (!signal.aborted) console.error("Picking cards failed:", error)
    return []
  }
}

async function loadCardData(): Promise<CardData> {
  const userId = await dataUserId()
  const [exercises, workouts, sessions] = await Promise.all([
    supabaseAdmin
      .from("exercises")
      .select("id, name, counts_bodyweight")
      .eq("user_id", userId)
      .order("name"),
    supabaseAdmin.from("workouts").select("name").eq("user_id", userId).order("name"),
    getRecentSessions(SESSIONS_LOADED),
  ])
  if (exercises.error) throw new Error(exercises.error.message)
  if (workouts.error) throw new Error(workouts.error.message)

  return {
    exercises: exercises.data,
    workouts: workouts.data.map((workout) => workout.name),
    sessions,
    getProfile: once(getProfile),
    getHealth: once(() => getHealthDays(HEALTH_DAYS)),
  }
}

function once<T>(load: () => Promise<T>) {
  let result: Promise<T> | undefined
  return () => (result ??= load())
}

async function loadCardOrNull(pick: CardPick, data: CardData): Promise<Card> {
  try {
    return await withTimeout(loadCard(pick, data))
  } catch (error) {
    console.error(`Card ${pick.name} failed:`, error)
    return null
  }
}

function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Took too long")), LOAD_TIMEOUT_MS)
  })
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer))
}

async function loadCard(pick: CardPick, data: CardData): Promise<Card> {
  switch (pick.name) {
    case "exercise_trend":
      return exerciseTrend(pick.exercise, pick.weeks, data)
    case "session_card":
      return sessionCard(pick.sessionId, data)
    case "session_compare":
      return sessionCompare(pick.workout, data)
    case "session_list":
      return sessionList(data)
    case "pr_table":
      return prTable(pick.muscleGroup)
    case "muscle_coverage":
      return muscleCoverage()
    case "template_card":
      return templateCard(pick.workout)
    case "stat_tiles":
      return statTiles(data)
    case "nutrition_day":
      return nutritionDay(pick.day, data)
    case "health_week":
      return healthWeek(pick.metric, data)
    case "profile_card":
      return profileCard(data)
    case "memory_card":
      return memoryCard()
  }
}

function daysAgo(days: number) {
  return new Date(Date.now() - days * DAY_MS).toISOString()
}

function shortDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: TIME_ZONE,
  })
}

async function exerciseTrend(name: string, weeks: number, data: CardData): Promise<Card> {
  const exercise = data.exercises.find((e) => e.name === name)
  if (!exercise) return null

  const { data: sets, error } = await supabaseAdmin
    .from("logged_lifts")
    .select("weight_lb, reps, estimated_1rm, performed_at")
    .eq("user_id", await dataUserId())
    .eq("exercise_id", exercise.id)
    .gte("performed_at", daysAgo(weeks * 7))
    .order("performed_at")

  if (error) throw new Error(error.message)

  const setsByDay = Map.groupBy(sets, (set) => day(set.performed_at))
  if (setsByDay.size < 2) return null

  const points = Array.from(setsByDay, ([date, daySets]) => {
    const best = daySets.reduce((a, b) =>
      Number(b.estimated_1rm) > Number(a.estimated_1rm) ? b : a,
    )
    return {
      date,
      label: shortDay(best.performed_at),
      oneRm: Math.round(Number(best.estimated_1rm) * 10) / 10,
      top: `${formatLoad(Number(best.weight_lb), exercise.counts_bodyweight)} × ${best.reps}`,
    }
  })

  return { name: "exercise_trend", props: { exercise: name, weeks, points } }
}

function sessionCard(id: string, { sessions }: CardData): Card {
  const session = sessions.find((s) => s.id === id)
  if (!session) return null

  const { title, notes, setCount, prCount, exercises } = session
  return {
    name: "session_card",
    props: {
      id,
      title,
      day: formatSessionDay(session.performedAt),
      duration: formatDuration(session.durationMinutes),
      notes,
      setCount,
      prCount,
      exercises,
    },
  }
}

function sessionCompare(workout: string, { sessions }: CardData): Card {
  const [current, previous] = sessions.filter((s) => !s.isUntitled && s.title === workout)
  if (!current || !previous) return null

  const currentTops = new Map(current.exercises.map((e) => [e.name, e.top]))
  const previousTops = new Map(previous.exercises.map((e) => [e.name, e.top]))
  const names = new Set([...currentTops.keys(), ...previousTops.keys()])

  return {
    name: "session_compare",
    props: {
      title: workout,
      currentDay: shortDay(current.performedAt),
      previousDay: shortDay(previous.performedAt),
      rows: Array.from(names, (name) => {
        const now = currentTops.get(name) ?? null
        const before = previousTops.get(name) ?? null
        return { name, current: now, previous: before, direction: compareTopSets(now, before) }
      }),
    },
  }
}

function compareTopSets(current: string | null, previous: string | null): CompareRow["direction"] {
  if (!current || !previous) return null

  const now = parseTopSet(current)
  const before = parseTopSet(previous)
  const difference = now.weight - before.weight || now.reps - before.reps
  if (difference === 0) return "same"
  return difference > 0 ? "up" : "down"
}

function parseTopSet(topSet: string) {
  const [load, reps] = topSet.split(" × ")
  return { weight: load === "BW" ? 0 : Number(load), reps: Number(reps) }
}

function sessionList({ sessions }: CardData): Card {
  if (sessions.length === 0) return null

  return {
    name: "session_list",
    props: {
      sessions: sessions.slice(0, SESSIONS_LISTED).map((session) => ({
        id: session.id,
        title: session.title,
        day: formatSessionDay(session.performedAt),
        duration: formatDuration(session.durationMinutes),
        setCount: session.setCount,
        prCount: session.prCount,
        muscleGroups: MUSCLE_GROUPS.filter((group) =>
          session.exercises.some((exercise) => exercise.muscleGroup === group),
        ),
      })),
    },
  }
}

async function prTable(muscleGroup: MuscleGroup | null): Promise<Card> {
  const { data, error } = await supabaseAdmin
    .from("exercise_stats")
    .select(
      "name, muscle_group, counts_bodyweight, pr_weight_lb, pr_reps, pr_estimated_1rm, pr_achieved_at",
    )
    .eq("user_id", await dataUserId())
    .in("muscle_group", muscleGroup ? [muscleGroup] : MUSCLE_GROUPS)
    .not("pr_reps", "is", null)
    .order("name")

  if (error) throw new Error(error.message)
  if (data.length === 0) return null

  const groups = MUSCLE_GROUPS.map((group) => ({
    muscleGroup: group,
    rows: data
      .filter((stat) => stat.muscle_group === group)
      .map((stat) => ({
        name: stat.name,
        load: prLoad(Number(stat.pr_weight_lb), stat.counts_bodyweight),
        reps: stat.pr_reps,
        oneRm: Number(stat.pr_estimated_1rm),
        date: shortDay(stat.pr_achieved_at),
      })),
  })).filter((group) => group.rows.length > 0)

  return { name: "pr_table", props: { muscleGroup, groups } }
}

function prLoad(weight: number, countsBodyweight: boolean) {
  if (weight === 0) return "BW"
  return countsBodyweight ? `+${weight}` : String(weight)
}

async function muscleCoverage(): Promise<Card> {
  const userId = await dataUserId()
  const [stats, recentSets] = await Promise.all([
    supabaseAdmin
      .from("exercise_stats")
      .select("muscle_group, latest_performed_at")
      .eq("user_id", userId),
    supabaseAdmin
      .from("logged_lifts")
      .select("exercises!inner ( muscle_group )")
      .eq("user_id", userId)
      .gte("performed_at", daysAgo(WINDOW_DAYS))
      .overrideTypes<{ exercises: { muscle_group: MuscleGroup } }[], { merge: false }>(),
  ])
  if (stats.error) throw new Error(stats.error.message)
  if (recentSets.error) throw new Error(recentSets.error.message)
  if (stats.data.length === 0) return null

  const groups = MUSCLE_GROUPS.filter((group) =>
    stats.data.some((stat) => stat.muscle_group === group),
  ).map((group) => {
    const lastTrained = stats.data
      .filter((stat) => stat.muscle_group === group && stat.latest_performed_at)
      .map((stat) => day(stat.latest_performed_at))
      .sort()
      .at(-1)

    return {
      muscleGroup: group,
      sets: recentSets.data.filter((set) => set.exercises.muscle_group === group).length,
      daysSince: lastTrained ? daysSince(lastTrained) : null,
    }
  })

  return {
    name: "muscle_coverage",
    props: { days: WINDOW_DAYS, groups: groups.sort((a, b) => b.sets - a.sets) },
  }
}

function daysSince(date: string) {
  const today = day(new Date().toISOString())
  return (Date.parse(today) - Date.parse(date)) / DAY_MS
}

type SavedWorkout = {
  name: string
  workout_exercises: {
    target_sets: number | null
    target_reps: number | null
    exercises: { name: string; muscle_group: MuscleGroup }
  }[]
}

async function templateCard(name: string): Promise<Card> {
  const userId = await dataUserId()
  const [workout, logged] = await Promise.all([
    supabaseAdmin
      .from("workouts")
      .select(
        "name, workout_exercises ( target_sets, target_reps, exercises ( name, muscle_group ) )",
      )
      .eq("user_id", userId)
      .eq("name", name)
      .order("sort_order", { referencedTable: "workout_exercises" })
      .maybeSingle()
      .overrideTypes<SavedWorkout, { merge: false }>(),
    supabaseAdmin
      .from("exercise_stats")
      .select("name")
      .eq("user_id", userId)
      .not("latest_performed_at", "is", null),
  ])
  if (workout.error) throw new Error(workout.error.message)
  if (logged.error) throw new Error(logged.error.message)
  if (!workout.data || workout.data.workout_exercises.length === 0) return null

  return {
    name: "template_card",
    props: {
      name: workout.data.name,
      exercises: workout.data.workout_exercises.map(({ target_sets, target_reps, exercises }) => ({
        name: exercises.name,
        muscleGroup: exercises.muscle_group,
        target: formatTarget(target_sets, target_reps),
        logged: logged.data.some((exercise) => exercise.name === exercises.name),
      })),
    },
  }
}

function formatTarget(sets: number | null, reps: number | null) {
  if (!sets) return null
  return reps ? `${sets}×${reps}` : `${sets} sets`
}

async function statTiles(data: CardData): Promise<Card> {
  const userId = await dataUserId()
  const since = daysAgo(WINDOW_DAYS)
  const [sessions, prs, health] = await Promise.all([
    supabaseAdmin
      .from("workout_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("performed_at", since),
    supabaseAdmin
      .from("prs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("achieved_at", since),
    data.getHealth(),
  ])
  if (sessions.error) throw new Error(sessions.error.message)
  if (prs.error) throw new Error(prs.error.message)

  const caption = `last ${WINDOW_DAYS} days`
  const tiles = [
    { label: "Sessions", value: String(sessions.count ?? 0), caption },
    { label: "PRs", value: String(prs.count ?? 0), caption },
  ]

  const nights = (health ?? []).flatMap((d) => (d.sleep ? [d.sleep.minutesAsleep] : []))
  if (nights.length > 0) {
    const minutes = average(nights)
    tiles.push({
      label: "Avg sleep",
      value: `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`,
      caption: nights.length === 1 ? "last night" : `last ${nights.length} nights`,
    })
  }

  const steps = (health ?? []).filter((d) => !d.isToday).map((d) => d.steps)
  if (steps.length > 0) {
    tiles.push({
      label: "Avg steps",
      value: average(steps).toLocaleString("en-US"),
      caption: `last ${steps.length} days`,
    })
  }

  return { name: "stat_tiles", props: { tiles } }
}

function average(values: number[]) {
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
}

function hasFood({ nutrition }: HealthDay) {
  return nutrition.calories + nutrition.protein + nutrition.carbs + nutrition.fat > 0
}

async function nutritionDay(which: "today" | "yesterday", data: CardData): Promise<Card> {
  const [health, profile] = await Promise.all([data.getHealth(), data.getProfile()])
  const logged = health?.[which === "today" ? 0 : 1]
  if (!logged || !hasFood(logged)) return null

  const { calories, protein, carbs, fat } = logged.nutrition
  return {
    name: "nutrition_day",
    props: {
      label: which === "today" ? "Today" : "Yesterday",
      isToday: logged.isToday,
      rows: [
        { label: "Calories", eaten: calories, goal: profile?.calorieGoal ?? null, unit: "kcal" },
        { label: "Protein", eaten: protein, goal: profile?.proteinGoalG ?? null, unit: "g" },
        { label: "Carbs", eaten: carbs, goal: profile?.carbGoalG ?? null, unit: "g" },
        { label: "Fat", eaten: fat, goal: profile?.fatGoalG ?? null, unit: "g" },
      ],
    },
  }
}

async function healthWeek(metric: HealthMetric | "all", data: CardData): Promise<Card> {
  const [health, profile] = await Promise.all([data.getHealth(), data.getProfile()])
  if (!health) return null

  const days = health.toReversed().map((d) => ({
    date: d.date,
    label: new Date(d.date).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
    isToday: d.isToday,
    calories: hasFood(d) ? d.nutrition.calories : null,
    protein: hasFood(d) ? d.nutrition.protein : null,
    sleepMinutes: d.sleep?.minutesAsleep ?? null,
    steps: d.steps,
  }))

  const isEmpty = {
    calories: days.every((d) => d.calories === null),
    protein: days.every((d) => d.protein === null),
    sleep: days.every((d) => d.sleepMinutes === null),
    steps: false,
    all: false,
  }
  if (isEmpty[metric]) return null

  const goals = {
    calories: profile?.calorieGoal ?? null,
    protein: profile?.proteinGoalG ?? null,
    sleep: SLEEP_GOAL_MINUTES,
    steps: null,
    all: null,
  }
  return { name: "health_week", props: { metric, goal: goals[metric], days } }
}

async function profileCard(data: CardData): Promise<Card> {
  const profile = await data.getProfile()
  if (!profile) return null

  return {
    name: "profile_card",
    props: {
      name: [profile.firstName, profile.lastName].filter(Boolean).join(" "),
      stats: [
        ...profileRow("Age", profile.age),
        ...profileRow("Height", profile.heightIn, " in"),
        ...profileRow("Weight", profile.weightLb, " lb"),
        ...profileRow("Level", profile.fitnessLevel),
      ],
      goals: profile.mainGoals,
      targets: [
        ...profileRow("Calories", profile.calorieGoal, " kcal"),
        ...profileRow("Protein", profile.proteinGoalG, " g"),
        ...profileRow("Carbs", profile.carbGoalG, " g"),
        ...profileRow("Fat", profile.fatGoalG, " g"),
      ],
    },
  }
}

function profileRow(label: string, value: string | number | null, unit = "") {
  return value === null ? [] : [{ label, value: `${value}${unit}` }]
}

async function memoryCard(): Promise<Card> {
  const notes = (await getMemory())
    .split("\n")
    .map((line) => line.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)

  return notes.length > 0 ? { name: "memory_card", props: { notes } } : null
}
