import { choice, noul, TypeSafeClient } from "@typesafe-ai/sdk"
import type { ChatMessage } from "@/lib/chat/types"
import type { HealthMetric } from "@/lib/coach/components"
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/muscle-groups"

const SHOW_THRESHOLD = 0.7
const DETAIL_THRESHOLD = 0.5
const TIMEOUT_MS = 2500
const MAX_CARDS = 3

export type JevInput = {
  message: string
  earlier: Pick<ChatMessage, "role" | "content">[]
  exercises: string[]
  workouts: string[]
  sessions: { id: string; day: string; title: string }[]
}

export type CardPick =
  | { name: "exercise_trend"; exercise: string; weeks: number }
  | { name: "session_card"; sessionId: string }
  | { name: "session_compare"; workout: string }
  | { name: "session_list" }
  | { name: "pr_table"; muscleGroup: MuscleGroup | null }
  | { name: "muscle_coverage" }
  | { name: "template_card"; workout: string }
  | { name: "stat_tiles" }
  | { name: "nutrition_day"; day: "today" | "yesterday" }
  | { name: "health_week"; metric: HealthMetric | "all" }
  | { name: "profile_card" }
  | { name: "memory_card" }

type CardName = CardPick["name"]

const EVERYTHING: CardPick[] = [
  { name: "profile_card" },
  { name: "stat_tiles" },
  { name: "session_list" },
  { name: "health_week", metric: "all" },
  { name: "pr_table", muscleGroup: null },
]

const NONE = "none"

const CONTEXT = "Read with the earlier messages as context:"

const everythingQuestion = noul(
  `${CONTEXT} is the latest message asking what information or data the coach has about them overall?`,
  {
    true: "It asks what data the coach can see or has access to, or asks for a summary of everything tracked.",
    false:
      "It asks about one topic, asks what the coach remembers from earlier chats, or is anything else.",
  },
)

const cardQuestions = {
  exercise_trend: noul(
    `${CONTEXT} is the latest message asking how one specific exercise has changed over time?`,
    {
      true: "It asks whether a named lift is progressing, stalling, dropping, or about its history or trend. A short follow-up that swaps a different exercise into an earlier question of that kind counts.",
      false:
        "No single exercise is meant, or it asks about something other than change over time.",
    },
  ),
  session_card: noul(
    `${CONTEXT} is the latest message asking what was done in one particular workout session?`,
    {
      true: "It asks to see, recall or review a single past workout, such as the last one or the last of a named workout.",
      false:
        "It asks what a saved workout routine contains, to compare workouts, about several workouts, a trend, a plan for a future workout, or something else.",
    },
  ),
  session_compare: noul(
    `${CONTEXT} is the latest message asking to compare the latest session of a workout against the time before?`,
    {
      true: "It asks whether they did better or worse than last time on a named workout day, or to compare two sessions.",
      false: "It asks about one session only, one exercise's trend, or something else.",
    },
  ),
  session_list: noul(
    `${CONTEXT} is the latest message asking about their recent workouts as a group?`,
    {
      true: "It asks how often or how consistently they have been training, how many times they worked out lately, which workouts they did recently, or to list recent sessions.",
      false: "It asks about one workout, one exercise, or something else.",
    },
  ),
  pr_table: noul(`${CONTEXT} is the latest message asking to see personal records or best lifts?`, {
    true: "It asks for PRs, bests or maxes, across the board or for a muscle group.",
    false: "It asks about one exercise's trend, one workout, or something else.",
  }),
  muscle_coverage: noul(
    `${CONTEXT} is the latest message asking how their training is spread across muscle groups?`,
    {
      true: "It asks which muscles or body parts they're neglecting or overtraining, about balance or volume per muscle group, or when a body part was last trained.",
      false: "It asks about one exercise, one workout, nutrition, or something else.",
    },
  ),
  template_card: noul(
    `${CONTEXT} is the latest message asking what exercises are in one of their saved workouts?`,
    {
      true: "It asks what a named workout or routine consists of, as saved.",
      false: "It asks what they actually did on a past day, for a new plan, or something else.",
    },
  ),
  stat_tiles: noul(
    `${CONTEXT} is the latest message asking how their training is going overall lately?`,
    {
      true: "It asks about overall progress, consistency or how the last weeks or month went, without naming one exercise.",
      false: "It asks about one exercise, one workout, food only, or something else.",
    },
  ),
  nutrition_day: noul(
    `${CONTEXT} is the latest message asking what they have eaten on a single day, today or yesterday?`,
    {
      true: "It asks about today's or yesterday's calories, protein or macros so far, or how much is left to eat.",
      false:
        "It asks about a week, about what their targets should be in general, or something else.",
    },
  ),
  health_week: noul(
    `${CONTEXT} is the latest message asking about their food, sleep or steps over the past week or several days?`,
    {
      true: "It asks whether they've been hitting calories or protein lately, how they've been sleeping, or how active they've been this week.",
      false: "It asks about a single day's food, about training, or something else.",
    },
  ),
  profile_card: noul(
    `${CONTEXT} is the latest message asking about their own profile, goals or daily targets?`,
    {
      true: "It asks what their goals, calorie or macro targets, bodyweight or level are, or whether they're on track for their goals.",
      false: "It asks about training data, what they ate, or something else.",
    },
  ),
  memory_card: noul(
    `${CONTEXT} is the latest message asking the coach to recall the personal notes it has saved about them?`,
    {
      true: "It uses words like remember, memory, notes or saved, asking what the coach has kept about them from earlier chats.",
      false:
        "It asks about workouts, training history, food or other tracked data, tells the coach something to remember, or is anything else.",
    },
  ),
}

const cardNames = Object.keys(cardQuestions) as CardName[]

function detailQuestions({ exercises, workouts, sessions }: JevInput) {
  return {
    exercise: choice(
      "Which exercise is the latest message about? Match loosely: a shortened or informal name means the listed exercise it most resembles.",
      { ...withoutDescriptions(exercises), [NONE]: "No exercise is mentioned at all." },
    ),
    weeks: choice("How far back does the latest message ask to look?", {
      "4": "About a month or less.",
      "12": "A few months, or no period is mentioned.",
      "26": "Half a year or longer, or all time.",
    }),
    session: choice(
      "Which workout session is the latest message about? 'Last workout' with no name means the most recent workout.",
      { ...describeSessions(sessions), [NONE]: "No past workout is being asked about." },
    ),
    workout: choice(
      "Which saved workout is the latest message about? Match loosely: 'back day' means the workout with back in its name.",
      { ...withoutDescriptions(workouts), [NONE]: "No saved workout is named." },
    ),
    muscle_group: choice("Which muscle group's records does the latest message ask for?", {
      ...withoutDescriptions(MUSCLE_GROUPS),
      [NONE]: "Every muscle group, or none is named.",
    }),
    food_day: choice("Which day's food does the latest message ask about?", {
      today: "Today, or no day is named.",
      yesterday: "Yesterday.",
    }),
    health_metric: choice("Which measure over the past days does the latest message ask about?", {
      calories: "Calories or how much they've eaten.",
      protein: "Protein.",
      sleep: "Sleep.",
      steps: "Steps, walking or activity.",
      all: "Several of these, or health in general.",
    }),
  }
}

function withoutDescriptions(labels: readonly string[]): Record<string, null> {
  return Object.fromEntries(labels.map((label) => [label, null]))
}

function describeSessions(sessions: JevInput["sessions"]): Record<string, string> {
  return Object.fromEntries(
    sessions.map(({ title, day }, i) => {
      const newest = i === 0 ? ", the most recent workout" : ""
      const newestOfTitle =
        sessions.findIndex((s) => s.title === title) === i ? `, the most recent ${title}` : ""
      return [`s${i}`, `${title} on ${day}${newest}${newestOfTitle}`]
    }),
  )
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
      questions: { ...cardQuestions, ...detailQuestions(input), everything: everythingQuestion },
    },
    { signal },
  )

  const everything = answers.everything.noul
  if (everything >= SHOW_THRESHOLD && everything > answers.memory_card.noul) return EVERYTHING

  const exercise = confidentChoice(answers.exercise)
  const weeks = Number(confidentChoice(answers.weeks) ?? 12)
  const sessionLabel = confidentChoice(answers.session)
  const session = input.sessions.find((_, i) => `s${i}` === sessionLabel)
  const workout = confidentChoice(answers.workout)

  const picks: Record<CardName, CardPick | null> = {
    exercise_trend: exercise ? { name: "exercise_trend", exercise, weeks } : null,
    session_card: session ? { name: "session_card", sessionId: session.id } : null,
    session_compare: workout ? { name: "session_compare", workout } : null,
    session_list: { name: "session_list" },
    pr_table: { name: "pr_table", muscleGroup: confidentChoice(answers.muscle_group) },
    muscle_coverage: { name: "muscle_coverage" },
    template_card: workout ? { name: "template_card", workout } : null,
    stat_tiles: { name: "stat_tiles" },
    nutrition_day: {
      name: "nutrition_day",
      day: confidentChoice(answers.food_day) ?? "today",
    },
    health_week: {
      name: "health_week",
      metric: confidentChoice(answers.health_metric) ?? "all",
    },
    profile_card: { name: "profile_card" },
    memory_card: { name: "memory_card" },
  }

  return cardNames
    .filter((name) => answers[name].noul >= SHOW_THRESHOLD)
    .sort((a, b) => answers[b].noul - answers[a].noul)
    .flatMap((name) => picks[name] ?? [])
    .slice(0, MAX_CARDS)
}
