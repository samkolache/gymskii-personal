import type { PrEffect } from "@/app/workout/actions"
import { dataUserId } from "@/lib/auth"
import { day } from "@/lib/coach/snapshot"
import { supabaseAdmin } from "@/lib/supabase/server"

const PAGE_SIZE = 1000

export type SavedSet = {
  id: string
  sessionId: string | null
  performedAt: string
  date: string
  number: number
  weightLb: number
  bodyweightLb: number
  reps: number
  isPr: boolean
}

export async function getSavedSets(exerciseId: string): Promise<SavedSet[]> {
  const rows = await getRows(exerciseId)
  const setsByDay = new Map<string, number>()

  return rows.map((row) => {
    const date = day(row.performed_at)
    const number = (setsByDay.get(date) ?? 0) + 1
    setsByDay.set(date, number)
    return {
      id: row.id,
      sessionId: row.session_id,
      performedAt: row.performed_at,
      date,
      number,
      weightLb: Number(row.weight_lb),
      bodyweightLb: Number(row.bodyweight_lb ?? 0),
      reps: row.reps,
      isPr: [row.prs].flat().some((pr) => pr !== null),
    }
  })
}

async function getRows(exerciseId: string) {
  const userId = await dataUserId()
  const loadPage = async (from: number) => {
    const { data, error } = await supabaseAdmin
      .from("logged_lifts")
      .select("id, session_id, performed_at, weight_lb, bodyweight_lb, reps, prs ( id )")
      .eq("user_id", userId)
      .eq("exercise_id", exerciseId)
      .order("performed_at")
      .order("created_at")
      .order("set_number")
      .order("id")
      .range(from, from + PAGE_SIZE - 1)

    if (error) throw new Error(error.message)
    return data
  }

  const rows = await loadPage(0)
  while (rows.length > 0 && rows.length % PAGE_SIZE === 0) {
    const page = await loadPage(rows.length)
    if (page.length === 0) break
    rows.push(...page)
  }
  return rows
}

export function predictPrEffect(sets: SavedSet[], corrected: SavedSet): PrEffect {
  const before = sets.filter((set) => set.isPr)
  const after = findPrs(sets.map((set) => (set.id === corrected.id ? corrected : set)))

  const isIn = (prs: SavedSet[], id: string) => prs.some((pr) => pr.id === id)
  const missingFrom = (prs: SavedSet[]) => (pr: SavedSet) =>
    pr.id !== corrected.id && !isIn(prs, pr.id)

  return {
    wasPr: isIn(before, corrected.id),
    isPr: isIn(after, corrected.id),
    othersAdded: after.filter(missingFrom(before)).length,
    othersRemoved: before.filter(missingFrom(after)).length,
    bestBefore: findBest(before),
    bestAfter: findBest(after),
  }
}

function findPrs(sets: SavedSet[]) {
  const prs: SavedSet[] = []
  for (const set of sets) {
    const best = prs.at(-1)
    if (!best || score(set) > score(best)) prs.push(set)
  }
  return prs
}

function findBest(prs: SavedSet[]) {
  if (prs.length === 0) return null
  const best = prs.reduce((top, pr) => (score(pr) > score(top) ? pr : top))
  return {
    weightLb: best.weightLb,
    reps: best.reps,
    estimated1rm: Math.round(score(best) / 300) / 10,
  }
}

function score({ weightLb, bodyweightLb, reps }: SavedSet) {
  return Math.round((weightLb + bodyweightLb) * 100) * (30 + reps)
}
