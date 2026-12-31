import { dataUserId } from "@/lib/auth"
import { askJev, hasJevKey, type CardPick } from "@/lib/chat/jev"
import type { ChatMessage } from "@/lib/chat/types"
import type { CoachComponent } from "@/lib/coach/components"
import { TIME_ZONE } from "@/lib/health"
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/muscle-groups"
import { supabaseAdmin } from "@/lib/supabase/server"

const LOAD_TIMEOUT_MS = 2500
const EARLIER_MESSAGES = 4
const EARLIER_MAX_CHARS = 400

export async function pickCards(
  message: string,
  history: ChatMessage[],
  signal: AbortSignal,
): Promise<CoachComponent[]> {
  if (!hasJevKey()) return []

  try {
    const earlier = history.slice(-EARLIER_MESSAGES).map(({ role, content }) => ({
      role,
      content: content.slice(0, EARLIER_MAX_CHARS),
    }))
    const picks = await askJev({ message, earlier }, signal)
    const cards = await Promise.all(picks.map(loadCardOrNull))
    return cards.filter((card) => card !== null)
  } catch (error) {
    if (!signal.aborted) console.error("Picking cards failed:", error)
    return []
  }
}

async function loadCardOrNull(pick: CardPick) {
  try {
    return await withTimeout(loadCard(pick))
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

async function loadCard(pick: CardPick): Promise<CoachComponent | null> {
  switch (pick.name) {
    case "pr_table":
      return prTable(pick.muscleGroup)
  }
}

function shortDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: TIME_ZONE,
  })
}

async function prTable(muscleGroup: MuscleGroup | null): Promise<CoachComponent | null> {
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
