import { choice, noul, TypeSafeClient } from "@typesafe-ai/sdk"
import type { ChatMessage } from "@/lib/chat/types"
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/muscle-groups"

const SHOW_THRESHOLD = 0.7
const DETAIL_THRESHOLD = 0.5
const TIMEOUT_MS = 2500
const MAX_CARDS = 3

export type JevInput = {
  message: string
  earlier: Pick<ChatMessage, "role" | "content">[]
}

export type CardPick = { name: "pr_table"; muscleGroup: MuscleGroup | null }

type CardName = CardPick["name"]

const NONE = "none"

const CONTEXT = "Read with the earlier messages as context:"

const cardQuestions = {
  pr_table: noul(`${CONTEXT} is the latest message asking to see personal records or best lifts?`, {
    true: "It asks for PRs, bests or maxes, across the board or for a muscle group.",
    false: "It asks about one exercise's trend, one workout, or something else.",
  }),
}

const cardNames = Object.keys(cardQuestions) as CardName[]

const detailQuestions = {
  muscle_group: choice("Which muscle group's records does the latest message ask for?", {
    ...Object.fromEntries(MUSCLE_GROUPS.map((group) => [group, null])),
    [NONE]: "Every muscle group, or none is named.",
  }),
}

let client: TypeSafeClient | undefined

function getClient() {
  return (client ??= new TypeSafeClient({ timeout: TIMEOUT_MS, retry: { maxRetries: 0 } }))
}

export function hasJevKey() {
  return Boolean(process.env.TYPESAFE_API_KEY)
}

function confidentChoice<Label extends string>(answer: { choice: Label; confidence: number }) {
  if (answer.confidence < DETAIL_THRESHOLD || answer.choice === NONE) return null
  return answer.choice as Exclude<Label, typeof NONE>
}

export async function askJev(input: JevInput, signal: AbortSignal): Promise<CardPick[]> {
  const { answers } = await getClient().systemOne(
    {
      state: { earlier_messages: input.earlier, latest_message: input.message },
      questions: { ...cardQuestions, ...detailQuestions },
    },
    { signal },
  )

  const picks: Record<CardName, CardPick | null> = {
    pr_table: {
      name: "pr_table",
      muscleGroup: confidentChoice(answers.muscle_group),
    },
  }

  return cardNames
    .filter((name) => answers[name].noul >= SHOW_THRESHOLD)
    .sort((a, b) => answers[b].noul - answers[a].noul)
    .flatMap((name) => picks[name] ?? [])
    .slice(0, MAX_CARDS)
}
