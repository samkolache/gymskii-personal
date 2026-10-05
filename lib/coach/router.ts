import { choice, noul, TypeSafeClient } from "@typesafe-ai/sdk"
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/muscle-groups"
import type { HealthMetric } from "@/lib/coach/components"

// Server-only. Decides which cards a question deserves.
//
// This is Jev, a classifier rather than a language model: it answers typed
// questions about the message with a probability each, in about a tenth of a
// second, and can't write anything. So it only ever picks — whether to show a
// card, and which exercise, session or muscle group from the lists it's given.
// The numbers on the card come from the database (lib/coach/cards.ts).

// How sure Jev has to be before a card is shown, and before a pick from a
// list is trusted. Below either, the coach just answers in text.
const SHOW_THRESHOLD = 0.7
const PICK_THRESHOLD = 0.5

// Most cards above one reply. The overview is the exception.
const MAX_CARDS = 3

// The router sits in front of every reply, so it gets one short attempt.
const TIMEOUT_MS = 2500

const WEEKS = { "4": 4, "12": 12, "26": 26 } as const
const DEFAULT_WEEKS = 12

let client: TypeSafeClient | undefined

function typesafe() {
  return (client ??= new TypeSafeClient({ timeout: TIMEOUT_MS, retry: { maxRetries: 0 } }))
}

export type RouteInput = {
  message: string
  // The last few messages before it, oldest first, so "and for pull-ups?"
  // can be read.
  earlier: { role: "user" | "assistant"; content: string }[]
  // Exercise names, as the catalog spells them.
  exercises: string[]
  // Newest first.
  sessions: { id: string; day: string; title: string }[]
  // Saved workout names.
  workouts: string[]
}

export type Route =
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

export type Routing = {
  routes: Route[]
  // They're asking for a workout to do. That card is the coach's to write
  // (the show_plan tool), so this only tells it to.
  wantsPlan: boolean
}

const NONE = "none"
const ALL = "all"
const NOTHING: Routing = { routes: [], wantsPlan: false }

// What "what data do you have" gets, in reading order.
const OVERVIEW: Route[] = [
  { name: "profile_card" },
  { name: "stat_tiles" },
  { name: "session_list" },
  { name: "health_week", metric: ALL },
  { name: "pr_table", muscleGroup: null },
]

const CONTEXT = "Read with the earlier messages as context:"

// Never throws: with no key, a timeout or an outage the chat carries on
// without cards.
export async function routeComponents(input: RouteInput, signal?: AbortSignal): Promise<Routing> {
  if (!process.env.TYPESAFE_API_KEY) return NOTHING

  // Choice labels are s1, s2… rather than ids; the description says which
  // session each is, and marks the newest of each workout.
  const seen = new Set<string>()
  const sessionLabels = Object.fromEntries(
    input.sessions.map((s, i) => {
      const tags = [i === 0 ? "the most recent workout" : null]
      if (!seen.has(s.title)) tags.push(`the most recent ${s.title}`)
      seen.add(s.title)
      const tag = tags.filter(Boolean).join(", ")
      return [`s${i + 1}`, `${s.title} on ${s.day}${tag ? ` (${tag})` : ""}`]
    }),
  )

  try {
    const { answers } = await typesafe().systemOne(
      {
        state: { earlier_messages: input.earlier, latest_message: input.message },
        questions: {
          // One yes/no per card.
          overview: noul(
            `${CONTEXT} is the latest message asking what information or data the coach has about them overall?`,
            {
              true: "It asks what data the coach can see or has access to, or asks for a summary of everything tracked.",
              false: "It asks about one topic, asks what the coach remembers from earlier chats, or is anything else.",
            },
          ),
          show_trend: noul(
            `${CONTEXT} is the latest message asking how one specific exercise has changed over time?`,
            {
              true: "It asks whether a named lift is progressing, stalling, dropping, or about its history or trend. A short follow-up that swaps a different exercise into an earlier question of that kind counts.",
              false: "No single exercise is meant, or it asks about something other than change over time.",
            },
          ),
          show_session: noul(
            `${CONTEXT} is the latest message asking what was done in one particular workout session?`,
            {
              true: "It asks to see, recall or review a single past workout, such as the last one or the last of a named workout.",
              false: "It asks what a saved workout routine contains, to compare workouts, about several workouts, a trend, a plan for a future workout, or something else.",
            },
          ),
          show_compare: noul(
            `${CONTEXT} is the latest message asking to compare the latest session of a workout against the time before?`,
            {
              true: "It asks whether they did better or worse than last time on a named workout day, or to compare two sessions.",
              false: "It asks about one session only, one exercise's trend, or something else.",
            },
          ),
          show_sessions: noul(
            `${CONTEXT} is the latest message asking about their recent workouts as a group?`,
            {
              true: "It asks how often or how consistently they have been training, how many times they worked out lately, which workouts they did recently, or to list recent sessions.",
              false: "It asks about one workout, one exercise, or something else.",
            },
          ),
          show_prs: noul(`${CONTEXT} is the latest message asking to see personal records or best lifts?`, {
            true: "It asks for PRs, bests or maxes, across the board or for a muscle group.",
            false: "It asks about one exercise's trend, one workout, or something else.",
          }),
          show_coverage: noul(
            `${CONTEXT} is the latest message asking how their training is spread across muscle groups?`,
            {
              true: "It asks which muscles or body parts they're neglecting or overtraining, about balance or volume per muscle group, or when a body part was last trained.",
              false: "It asks about one exercise, one workout, nutrition, or something else.",
            },
          ),
          show_template: noul(
            `${CONTEXT} is the latest message asking what exercises are in one of their saved workouts?`,
            {
              true: "It asks what a named workout or routine consists of, as saved.",
              false: "It asks what they actually did on a past day, for a new plan, or something else.",
            },
          ),
          show_stats: noul(
            `${CONTEXT} is the latest message asking how their training is going overall lately?`,
            {
              true: "It asks about overall progress, consistency or how the last weeks or month went, without naming one exercise.",
              false: "It asks about one exercise, one workout, food only, or something else.",
            },
          ),
          show_nutrition_day: noul(
            `${CONTEXT} is the latest message asking what they have eaten on a single day, today or yesterday?`,
            {
              true: "It asks about today's or yesterday's calories, protein or macros so far, or how much is left to eat.",
              false: "It asks about a week, about what their targets should be in general, or something else.",
            },
          ),
          show_health_week: noul(
            `${CONTEXT} is the latest message asking about their food, sleep or steps over the past week or several days?`,
            {
              true: "It asks whether they've been hitting calories or protein lately, how they've been sleeping, or how active they've been this week.",
              false: "It asks about a single day's food, about training, or something else.",
            },
          ),
          show_profile: noul(
            `${CONTEXT} is the latest message asking about their own profile, goals or daily targets?`,
            {
              true: "It asks what their goals, calorie or macro targets, bodyweight or level are, or whether they're on track for their goals.",
              false: "It asks about training data, what they ate, or something else.",
            },
          ),
          show_memory: noul(
            `${CONTEXT} is the latest message asking the coach to recall the personal notes it has saved about them?`,
            {
              true: "It uses words like remember, memory, notes or saved, asking what the coach has kept about them from earlier chats.",
              false: "It asks about workouts, training history, food or other tracked data, tells the coach something to remember, or is anything else.",
            },
          ),
          wants_plan: noul(
            `${CONTEXT} is the latest message asking the coach to propose exercises to do?`,
            {
              true: "It asks what to do next session, for a workout or routine to follow, or for a replacement or alternative exercise.",
              false: "It asks about past training, data, food, or something else.",
            },
          ),

          // What each card is about.
          exercise: choice(
            "Which exercise is the latest message about? Match loosely: a shortened or informal name means the listed exercise it most resembles.",
            {
              ...Object.fromEntries(input.exercises.map((name) => [name, null])),
              [NONE]: "No exercise is mentioned at all.",
            },
          ),
          weeks: choice("How far back does the latest message ask to look?", {
            "4": "About a month or less.",
            "12": "A few months, or no period is mentioned.",
            "26": "Half a year or longer, or all time.",
          }),
          session: choice(
            "Which workout session is the latest message about? 'Last workout' with no name means the most recent workout.",
            {
              ...sessionLabels,
              [NONE]: "No past workout is being asked about.",
            },
          ),
          workout: choice(
            "Which saved workout is the latest message about? Match loosely: 'back day' means the workout with back in its name.",
            {
              ...Object.fromEntries(input.workouts.map((name) => [name, null])),
              [NONE]: "No saved workout is named.",
            },
          ),
          muscle_group: choice("Which muscle group's records does the latest message ask for?", {
            ...Object.fromEntries(MUSCLE_GROUPS.map((group) => [group, null])),
            [ALL]: "Every muscle group, or none is named.",
          }),
          nutrition_day: choice("Which day's food does the latest message ask about?", {
            today: "Today, or no day is named.",
            yesterday: "Yesterday.",
          }),
          health_metric: choice("Which measure over the past days does the latest message ask about?", {
            calories: "Calories or how much they've eaten.",
            protein: "Protein.",
            sleep: "Sleep.",
            steps: "Steps, walking or activity.",
            [ALL]: "Several of these, or health in general.",
          }),
        },
      },
      { signal },
    )

    const wantsPlan = answers.wants_plan.noul >= SHOW_THRESHOLD
    // "What do you remember" reads a lot like "what do you know"; memory wins.
    if (answers.overview.noul >= SHOW_THRESHOLD && answers.overview.noul > answers.show_memory.noul) {
      return { routes: OVERVIEW, wantsPlan }
    }

    // The labels built from lists aren't in the answer's type, only "none" is.
    const exercise: string = answers.exercise.choice
    const session: string = answers.session.choice
    const workout: string = answers.workout.choice
    const pickedSession = input.sessions[Number(session.slice(1)) - 1]
    const sure = (answer: { confidence: number }) => answer.confidence >= PICK_THRESHOLD

    // Each card with how sure Jev was that it belongs; null when the thing
    // it's about couldn't be pinned down.
    const candidates: [number, Route | null][] = [
      [
        answers.show_trend.noul,
        exercise !== NONE && sure(answers.exercise)
          ? {
              name: "exercise_trend",
              exercise,
              weeks: sure(answers.weeks) ? WEEKS[answers.weeks.choice] : DEFAULT_WEEKS,
            }
          : null,
      ],
      [
        answers.show_session.noul,
        session !== NONE && sure(answers.session) && pickedSession
          ? { name: "session_card", sessionId: pickedSession.id }
          : null,
      ],
      [
        answers.show_compare.noul,
        workout !== NONE && sure(answers.workout) ? { name: "session_compare", workout } : null,
      ],
      [answers.show_sessions.noul, { name: "session_list" }],
      [
        answers.show_prs.noul,
        {
          name: "pr_table",
          muscleGroup:
            answers.muscle_group.choice !== ALL && sure(answers.muscle_group)
              ? (answers.muscle_group.choice as MuscleGroup)
              : null,
        },
      ],
      [answers.show_coverage.noul, { name: "muscle_coverage" }],
      [
        answers.show_template.noul,
        workout !== NONE && sure(answers.workout) ? { name: "template_card", workout } : null,
      ],
      [answers.show_stats.noul, { name: "stat_tiles" }],
      [
        answers.show_nutrition_day.noul,
        {
          name: "nutrition_day",
          day: sure(answers.nutrition_day) ? answers.nutrition_day.choice : "today",
        },
      ],
      [
        answers.show_health_week.noul,
        {
          name: "health_week",
          metric: sure(answers.health_metric) ? answers.health_metric.choice : ALL,
        },
      ],
      [answers.show_profile.noul, { name: "profile_card" }],
      [answers.show_memory.noul, { name: "memory_card" }],
    ]

    const routes = candidates
      .filter((c): c is [number, Route] => c[0] >= SHOW_THRESHOLD && c[1] !== null)
      .sort((a, b) => b[0] - a[0])
      .slice(0, MAX_CARDS)
      .map(([, route]) => route)

    return { routes, wantsPlan }
  } catch (error) {
    console.warn("Coach router failed:", error instanceof Error ? error.message : error)
    return NOTHING
  }
}
