import { connection } from "next/server"
import { dataUserId, getViewer } from "@/lib/auth"
import { DEMO_LATE_BEDTIME_FROM, DEMO_LATE_BEDTIME_UNTIL, DEMO_SLEEP } from "@/lib/demo"
import { supabaseAdmin } from "@/lib/supabase/server"

// Server-only: Google Health API (the Fitbit data), read with each user's
// stored refresh token. The token lives in health_connections and is written
// at sign-in (/auth/callback) or on a reconnect (/api/health/callback).

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
const TOKEN_URL = "https://oauth2.googleapis.com/token"
const API_URL = "https://health.googleapis.com/v4/users/me/dataTypes"

// Also asked for at sign-in, so one consent screen covers both.
export const HEALTH_SCOPES = [
  "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly",
  "https://www.googleapis.com/auth/googlehealth.sleep.readonly",
  "https://www.googleapis.com/auth/googlehealth.nutrition.readonly",
]

// "Today" is the user's day, not the server's — a UTC host would otherwise
// roll the tiles over at 8pm.
export const TIME_ZONE = "America/New_York"

// Read lazily rather than thrown at import like lib/auth: a missing Fitbit
// config should blank two tiles, not take the dashboard down.
function oauthConfig() {
  const clientId = process.env.GOOGLE_HEALTH_CLIENT_ID
  const clientSecret = process.env.GOOGLE_HEALTH_CLIENT_SECRET
  const redirectUri = process.env.GOOGLE_HEALTH_REDIRECT_URI

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error("Missing GOOGLE_HEALTH_* variables in .env.local")
  }
  return { clientId, clientSecret, redirectUri }
}

// ---------------------------------------------------------------------------
// OAuth
// ---------------------------------------------------------------------------

export function buildConsentUrl(state: string): string {
  const { clientId, redirectUri } = oauthConfig()

  const url = new URL(AUTH_URL)
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: HEALTH_SCOPES.join(" "),
    // offline + consent together are what make Google hand back a refresh
    // token on every connect, not just the first.
    access_type: "offline",
    prompt: "consent",
    state,
  }).toString()

  return url.toString()
}

type TokenResponse = {
  access_token: string
  expires_in: number
  refresh_token?: string
  refresh_token_expires_in?: number
  scope?: string
}

async function requestToken(params: Record<string, string>): Promise<TokenResponse> {
  const { clientId, clientSecret } = oauthConfig()

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      ...params,
    }),
  })
  const body = await res.json()

  if (!res.ok) {
    throw new Error(body.error_description ?? body.error ?? "Google token request failed")
  }
  return body as TokenResponse
}

// Stores a user's refresh token, replacing whatever connection was there.
// Google doesn't say how long the one from sign-in lasts, hence the optional
// lifetime.
export async function saveRefreshToken(
  userId: string,
  refreshToken: string,
  scope = HEALTH_SCOPES.join(" "),
  expiresInSeconds?: number,
): Promise<void> {
  const { error } = await supabaseAdmin.from("health_connections").upsert(
    {
      user_id: userId,
      refresh_token: refreshToken,
      scope,
      refresh_expires_at: expiresInSeconds
        ? new Date(Date.now() + expiresInSeconds * 1000).toISOString()
        : null,
    },
    { onConflict: "user_id" },
  )

  if (error) throw new Error(error.message)

  // Whatever access token was minted from the old connection is stale.
  accessTokens.delete(userId)
}

// Trades the one-time code from the consent redirect for a refresh token and
// stores it for the signed-in user.
export async function saveConnection(userId: string, code: string): Promise<void> {
  const token = await requestToken({
    code,
    redirect_uri: oauthConfig().redirectUri,
    grant_type: "authorization_code",
  })

  if (!token.refresh_token) throw new Error("Google did not return a refresh token")

  await saveRefreshToken(userId, token.refresh_token, token.scope, token.refresh_token_expires_in)

  accessTokens.set(userId, {
    value: token.access_token,
    expiresAt: expiry(token.expires_in),
  })
}

// Access tokens last an hour, so each user's is kept in memory and reused
// until a minute before it lapses. Per server instance, which is all it needs
// to be.
const accessTokens = new Map<string, { value: string; expiresAt: number }>()

function expiry(expiresIn: number) {
  return Date.now() + (expiresIn - 60) * 1000
}

async function getAccessToken(userId: string): Promise<string> {
  const held = accessTokens.get(userId)
  if (held && held.expiresAt > Date.now()) return held.value

  const { data, error } = await supabaseAdmin
    .from("health_connections")
    .select("refresh_token")
    .eq("user_id", userId)
    .maybeSingle()

  if (error) throw new Error(error.message)
  if (!data) throw new Error("Fitbit is not connected")

  const token = await requestToken({
    refresh_token: data.refresh_token,
    grant_type: "refresh_token",
  })

  accessTokens.set(userId, {
    value: token.access_token,
    expiresAt: expiry(token.expires_in),
  })
  return token.access_token
}

// ---------------------------------------------------------------------------
// Daily totals
// ---------------------------------------------------------------------------

type CivilDate = { year: number; month: number; day: number }

function civilDate(at: Date): CivilDate {
  // en-CA formats as YYYY-MM-DD.
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
  })
    .format(at)
    .split("-")
    .map(Number)
  return { year, month, day }
}

function nextDay({ year, month, day }: CivilDate): CivilDate {
  const next = new Date(Date.UTC(year, month - 1, day + 1))
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  }
}

type StepsRollup = { steps?: { countSum?: string } }
type ActiveMinutesRollup = {
  activeMinutes?: {
    activeMinutesRollupByActivityLevel?: {
      activityLevel: string
      activeMinutesSum: string
    }[]
  }
}

// One day's rollup for a data type. Google omits the row entirely for a day
// with nothing recorded, hence the undefined.
async function dailyRollUp<T>(
  userId: string,
  dataType: string,
  date: CivilDate,
): Promise<T | undefined> {
  const midnight = { hours: 0, minutes: 0 }

  const res = await fetch(`${API_URL}/${dataType}/dataPoints:dailyRollUp`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await getAccessToken(userId)}`,
      "Content-Type": "application/json",
    },
    // Closed-open, so [today 00:00, tomorrow 00:00) is exactly one day.
    body: JSON.stringify({
      range: {
        start: { date, time: midnight },
        end: { date: nextDay(date), time: midnight },
      },
    }),
  })
  const body = await res.json()

  if (!res.ok) throw new Error(body.error?.message ?? `Google Health ${res.status}`)
  return body.rollupDataPoints?.[0] as T | undefined
}

export type DailyActivity = { steps: number; activeMinutes: number }

// Nothing in this file is cached: a cached read serves its stale entry once
// more while it refetches, so new data took two refreshes to show up.
async function getDailyActivity(
  userId: string,
  year: number,
  month: number,
  day: number,
): Promise<DailyActivity> {
  const date = { year, month, day }
  const [steps, active] = await Promise.all([
    dailyRollUp<StepsRollup>(userId, "steps", date),
    dailyRollUp<ActiveMinutesRollup>(userId, "active-minutes", date),
  ])

  return {
    steps: Number(steps?.steps?.countSum ?? 0),
    activeMinutes: (active?.activeMinutes?.activeMinutesRollupByActivityLevel ?? [])
      .filter((level) => level.activityLevel !== "SEDENTARY")
      .reduce((sum, level) => sum + Number(level.activeMinutesSum), 0),
  }
}

// null means the numbers couldn't be had — not connected, token lapsed, Google
// down — and callers render a dash rather than a zero.
export async function getTodayActivity(): Promise<DailyActivity | null> {
  await connection()

  try {
    const { year, month, day } = civilDate(new Date())
    return await getDailyActivity(await dataUserId(), year, month, day)
  } catch (error) {
    console.error("Fitbit stats unavailable:", error)
    return null
  }
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

// One entry per weekday, Mon to Sun. `steps` is null for a day that hasn't
// happened yet, so the chart leaves a gap rather than drawing a zero.
export type WeekSteps = {
  today: number
  days: { day: string; steps: number | null }[]
}

// The week containing the given date, Monday first.
async function fetchWeekSteps(
  userId: string,
  year: number,
  month: number,
  day: number,
): Promise<WeekSteps> {
  // Civil dates are handled as UTC midnights so the arithmetic never
  // touches the server's own zone.
  const today = new Date(Date.UTC(year, month - 1, day))
  const todayIndex = (today.getUTCDay() + 6) % 7

  const counts = await Promise.all(
    WEEKDAYS.slice(0, todayIndex + 1).map(async (_, i) => {
      const at = new Date(Date.UTC(year, month - 1, day - todayIndex + i))
      const rollup = await dailyRollUp<StepsRollup>(userId, "steps", {
        year: at.getUTCFullYear(),
        month: at.getUTCMonth() + 1,
        day: at.getUTCDate(),
      })
      return Number(rollup?.steps?.countSum ?? 0)
    }),
  )

  return {
    today: counts[todayIndex],
    days: WEEKDAYS.map((name, i) => ({
      day: name,
      steps: counts[i] ?? null,
    })),
  }
}

export async function getWeekSteps(): Promise<WeekSteps | null> {
  await connection()

  try {
    const { year, month, day } = civilDate(new Date())
    return await fetchWeekSteps(await dataUserId(), year, month, day)
  } catch (error) {
    console.error("Fitbit steps unavailable:", error)
    return null
  }
}

// ---------------------------------------------------------------------------
// Nutrition
// ---------------------------------------------------------------------------

// Carbs and fat get fields of their own; protein only appears in the
// nutrients list.
type NutritionRollup = {
  nutritionLog?: {
    energy?: { kcalSum?: number }
    totalCarbohydrate?: { gramsSum?: number }
    totalFat?: { gramsSum?: number }
    nutrients?: { nutrient: string; quantity?: { gramsSum?: number } }[]
  }
}

export type DailyNutrition = {
  calories: number
  carbs: number
  protein: number
  fat: number
}

// Only what was logged by hand in the Fitbit app; a day with no entries is
// all zeros.
async function getDailyNutrition(
  userId: string,
  year: number,
  month: number,
  day: number,
): Promise<DailyNutrition> {
  const log = (await dailyRollUp<NutritionRollup>(userId, "nutrition-log", { year, month, day }))
    ?.nutritionLog
  const protein = log?.nutrients?.find((n) => n.nutrient === "PROTEIN")

  return {
    calories: Math.round(log?.energy?.kcalSum ?? 0),
    carbs: Math.round(log?.totalCarbohydrate?.gramsSum ?? 0),
    protein: Math.round(protein?.quantity?.gramsSum ?? 0),
    fat: Math.round(log?.totalFat?.gramsSum ?? 0),
  }
}

export async function getTodayNutrition(): Promise<DailyNutrition | null> {
  await connection()

  try {
    const { year, month, day } = civilDate(new Date())
    return await getDailyNutrition(await dataUserId(), year, month, day)
  } catch (error) {
    console.error("Fitbit nutrition unavailable:", error)
    return null
  }
}

type NutritionPoint = {
  nutritionLog: {
    interval: {
      startTime: string
      civilStartTime: {
        date: CivilDate
        time?: { hours?: number; minutes?: number }
      }
    }
    energy?: { kcal?: number }
    mealType?: string
    foodDisplayName?: string
  }
}

// Today's log entries. The list comes back newest first, so paging stops at
// the first entry from an earlier day.
async function todaysFoodEntries(
  userId: string,
  today: CivilDate,
): Promise<NutritionPoint["nutritionLog"][]> {
  const entries: NutritionPoint["nutritionLog"][] = []
  let pageToken = ""

  for (let page = 0; page < 5; page++) {
    const url = new URL(`${API_URL}/nutrition-log/dataPoints`)
    url.searchParams.set("pageSize", "25")
    if (pageToken) url.searchParams.set("pageToken", pageToken)

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${await getAccessToken(userId)}` },
    })
    const body = await res.json()

    if (!res.ok) throw new Error(body.error?.message ?? `Google Health ${res.status}`)

    for (const point of (body.dataPoints as NutritionPoint[] | undefined) ?? []) {
      const { date } = point.nutritionLog.interval.civilStartTime
      if (date.year !== today.year || date.month !== today.month || date.day !== today.day) {
        return entries
      }
      entries.push(point.nutritionLog)
    }

    pageToken = body.nextPageToken ?? ""
    if (!pageToken) break
  }

  return entries
}

export type LastMeal = {
  meal: string
  time: string
  calories: number
  // Biggest first.
  items: { name: string; calories: number }[]
}

// The meal of the most recently logged entry today, with every food logged
// under it. The time is whatever Fitbit recorded for the entry, which can be
// when it was logged rather than when it was eaten.
async function fetchLastMeal(userId: string, today: CivilDate): Promise<LastMeal | null> {
  const entries = await todaysFoodEntries(userId, today)
  if (entries.length === 0) return null

  const latest = entries.reduce((a, b) => (b.interval.startTime > a.interval.startTime ? b : a))
  const items = entries
    .filter((entry) => entry.mealType === latest.mealType)
    .map((entry) => ({
      name: entry.foodDisplayName ?? "Unnamed food",
      calories: Math.round(entry.energy?.kcal ?? 0),
    }))
    .sort((a, b) => b.calories - a.calories)

  const { hours = 0, minutes = 0 } = latest.interval.civilStartTime.time ?? {}
  const meal = (latest.mealType ?? "MEAL").toLowerCase().replaceAll("_", " ")

  return {
    meal: meal.charAt(0).toUpperCase() + meal.slice(1),
    time: `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`,
    calories: items.reduce((sum, item) => sum + item.calories, 0),
    items,
  }
}

// null covers both "nothing logged today" and "couldn't reach Fitbit".
export async function getLastMeal(): Promise<LastMeal | null> {
  await connection()

  try {
    return await fetchLastMeal(await dataUserId(), civilDate(new Date()))
  } catch (error) {
    console.error("Fitbit meals unavailable:", error)
    return null
  }
}

// ---------------------------------------------------------------------------
// Sleep
// ---------------------------------------------------------------------------

type SleepStage = { startTime: string; endTime: string; type: string }
type SleepPoint = {
  sleep: {
    interval: {
      startTime: string
      endTime: string
      startUtcOffset?: string
      endUtcOffset?: string
    }
    stages?: SleepStage[]
    metadata?: { mainSleep?: boolean }
    summary?: { minutesAsleep?: string }
  }
}

// The list comes back newest first, in pages of uneven size — the first can
// even be empty with a token for the next — so this walks pages until a main
// sleep turns up. Naps are separate sessions and are skipped.
async function latestMainSleep(userId: string): Promise<SleepPoint["sleep"] | null> {
  let pageToken = ""

  for (let page = 0; page < 5; page++) {
    const url = new URL(`${API_URL}/sleep/dataPoints`)
    url.searchParams.set("pageSize", "25")
    if (pageToken) url.searchParams.set("pageToken", pageToken)

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${await getAccessToken(userId)}` },
    })
    const body = await res.json()

    if (!res.ok) throw new Error(body.error?.message ?? `Google Health ${res.status}`)

    const main = (body.dataPoints as SleepPoint[] | undefined)?.find(
      (point) => point.sleep.metadata?.mainSleep,
    )
    if (main) return main.sleep

    pageToken = body.nextPageToken ?? ""
    if (!pageToken) break
  }

  return null
}

// "-18000s" -> -18000. The session carries the offset it was recorded in, so
// clock times read right even for a night slept in another time zone.
function offsetSeconds(offset: string | undefined): number {
  return offset ? parseInt(offset, 10) : 0
}

function clockTime(iso: string, offset: string | undefined): string {
  return new Date(new Date(iso).getTime() + offsetSeconds(offset) * 1000).toLocaleTimeString(
    "en-US",
    {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    },
  )
}

// Minutes past local midnight, for placing the session on a timeline.
function clockMinutes(iso: string, offset: string | undefined): number {
  const local = new Date(new Date(iso).getTime() + offsetSeconds(offset) * 1000)
  return local.getUTCHours() * 60 + local.getUTCMinutes()
}

// Fitbit's own minutesToFallAsleep is reported as 0, so the latency is read
// off the timeline instead: the awake stretch before the first sleep stage.
function minutesToFallAsleep(stages: SleepStage[] | undefined): number {
  const first = [...(stages ?? [])].sort((a, b) => a.startTime.localeCompare(b.startTime))[0]
  if (first?.type !== "AWAKE") return 0

  return Math.round(
    (new Date(first.endTime).getTime() - new Date(first.startTime).getTime()) / 60_000,
  )
}

export type SleepSummary = {
  minutesAsleep: number
  bedtime: string
  wakeTime: string
  // The same two instants as minutes past local midnight (0–1439).
  bedtimeMinutes: number
  wakeMinutes: number
  // False when the latest session ended on an earlier day — nothing recorded
  // last night — so the copy doesn't claim an old wake-up as today's.
  wokeToday: boolean
  minutesToFallAsleep: number
}

async function getSleepSummary(
  userId: string,
  year: number,
  month: number,
  day: number,
): Promise<SleepSummary | null> {
  const sleep = await latestMainSleep(userId)
  if (!sleep) return null

  const { interval } = sleep
  const woke = civilDate(new Date(interval.endTime))

  return {
    minutesAsleep: Number(sleep.summary?.minutesAsleep ?? 0),
    bedtime: clockTime(interval.startTime, interval.startUtcOffset),
    wakeTime: clockTime(interval.endTime, interval.endUtcOffset),
    bedtimeMinutes: clockMinutes(interval.startTime, interval.startUtcOffset),
    wakeMinutes: clockMinutes(interval.endTime, interval.endUtcOffset),
    wokeToday: woke.year === year && woke.month === month && woke.day === day,
    minutesToFallAsleep: minutesToFallAsleep(sleep.stages),
  }
}

// null covers both "no sleep recorded" and "couldn't reach Fitbit". The demo
// swaps a late night for the stand-in in lib/demo.ts.
export async function getLastSleep(): Promise<SleepSummary | null> {
  await connection()

  try {
    const { year, month, day } = civilDate(new Date())
    const sleep = await getSleepSummary(await dataUserId(), year, month, day)
    if (!sleep || (await getViewer())?.kind !== "demo") return sleep

    const late =
      sleep.bedtimeMinutes >= DEMO_LATE_BEDTIME_FROM &&
      sleep.bedtimeMinutes < DEMO_LATE_BEDTIME_UNTIL
    return late ? { ...sleep, ...DEMO_SLEEP } : sleep
  } catch (error) {
    console.error("Fitbit sleep unavailable:", error)
    return null
  }
}

export const SLEEP_GOAL_MINUTES = 8 * 60

// ---------------------------------------------------------------------------
// By date — what the coach reads
// ---------------------------------------------------------------------------

const isoDate = ({ year, month, day }: CivilDate) =>
  `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`

function parseIsoDate(iso: string): CivilDate {
  const [year, month, day] = iso.split("-").map(Number)
  return { year, month, day }
}

function shiftDays({ year, month, day }: CivilDate, by: number): CivilDate {
  const at = new Date(Date.UTC(year, month - 1, day + by))
  return {
    year: at.getUTCFullYear(),
    month: at.getUTCMonth() + 1,
    day: at.getUTCDate(),
  }
}

export type SleepNight = {
  minutesAsleep: number
  bedtime: string
  wakeTime: string
}

// Main sleeps keyed by the date they ended on — the morning, in the offset the
// session was recorded in. Walks the newest-first list until it passes the
// start of the range, so a range far in the past can come back short.
async function getSleepByWakeDate(
  userId: string,
  startIso: string,
  endIso: string,
): Promise<Record<string, SleepNight>> {
  const nights: Record<string, SleepNight> = {}
  let pageToken = ""

  for (let page = 0; page < 8; page++) {
    const url = new URL(`${API_URL}/sleep/dataPoints`)
    url.searchParams.set("pageSize", "25")
    if (pageToken) url.searchParams.set("pageToken", pageToken)

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${await getAccessToken(userId)}` },
    })
    const body = await res.json()

    if (!res.ok) throw new Error(body.error?.message ?? `Google Health ${res.status}`)

    for (const { sleep } of (body.dataPoints as SleepPoint[] | undefined) ?? []) {
      const { interval } = sleep
      const woke = new Date(
        new Date(interval.endTime).getTime() + offsetSeconds(interval.endUtcOffset) * 1000,
      )
        .toISOString()
        .slice(0, 10)

      if (woke < startIso) return nights
      if (woke > endIso || !sleep.metadata?.mainSleep || nights[woke]) continue

      nights[woke] = {
        minutesAsleep: Number(sleep.summary?.minutesAsleep ?? 0),
        bedtime: clockTime(interval.startTime, interval.startUtcOffset),
        wakeTime: clockTime(interval.endTime, interval.endUtcOffset),
      }
    }

    pageToken = body.nextPageToken ?? ""
    if (!pageToken) break
  }

  return nights
}

export type HealthDay = {
  // YYYY-MM-DD, in TIME_ZONE.
  date: string
  isToday: boolean
  steps: number
  activeMinutes: number
  // All zeros when nothing was logged that day.
  nutrition: DailyNutrition
  // The main sleep that ended that morning; null when none was recorded.
  sleep: SleepNight | null
}

export const HEALTH_DAYS_MAX = 14

// `days` consecutive days ending on `end` (YYYY-MM-DD; today when omitted or
// in the future), newest first. null when the numbers couldn't be had.
export async function getHealthDays(days: number, end?: string): Promise<HealthDay[] | null> {
  await connection()

  try {
    const userId = await dataUserId()
    const today = isoDate(civilDate(new Date()))
    const last = parseIsoDate(end && end < today ? end : today)
    const dates = Array.from({ length: Math.min(Math.max(days, 1), HEALTH_DAYS_MAX) }, (_, i) =>
      shiftDays(last, -i),
    )

    const [nights, perDay] = await Promise.all([
      getSleepByWakeDate(userId, isoDate(dates[dates.length - 1]), isoDate(last)),
      Promise.all(
        dates.map(({ year, month, day }) =>
          Promise.all([
            getDailyActivity(userId, year, month, day),
            getDailyNutrition(userId, year, month, day),
          ]),
        ),
      ),
    ])

    return dates.map((date, i) => {
      const [activity, nutrition] = perDay[i]
      const iso = isoDate(date)
      return {
        date: iso,
        isToday: iso === today,
        ...activity,
        nutrition,
        sleep: nights[iso] ?? null,
      }
    })
  } catch (error) {
    console.error("Fitbit history unavailable:", error)
    return null
  }
}

// 437 -> "7 hrs and 17 mins"; whole hours and sub-hour spans drop the other half.
export function formatDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  const h = `${hrs} ${hrs === 1 ? "hr" : "hrs"}`
  const m = `${mins} ${mins === 1 ? "min" : "mins"}`

  if (hrs === 0) return m
  return mins === 0 ? h : `${h} and ${m}`
}

// ---------------------------------------------------------------------------
// Stat tile formatting
// ---------------------------------------------------------------------------

// 4356 -> "4k". Under a thousand the plain count says more than "0k".
export function formatSteps(steps: number | undefined): string {
  if (steps == null) return "—"
  return steps < 1000 ? String(steps) : `${Math.round(steps / 1000)}k`
}

// Hours to one decimal, dropping a trailing ".0".
export function formatActiveHours(minutes: number | undefined): string {
  if (minutes == null) return "—"
  const hours = Math.round(minutes / 6) / 10
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(1)
}
