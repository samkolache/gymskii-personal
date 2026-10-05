import type Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"
import { dataUserId } from "@/lib/auth"
import { supabaseAdmin } from "@/lib/supabase/server"
import { getRecentSessions, getSession } from "@/lib/workout-history"
import { getHealthDays, HEALTH_DAYS_MAX } from "@/lib/health"
import { day, formatLoad, healthLine, sessionDetail, sessionLines } from "@/lib/coach/snapshot"
import { MEMORY_MAX_CHARS, saveMemory } from "@/lib/coach/store"
import type { CoachComponent } from "@/lib/coach/components"

// Server-only. What the coach can do beyond reading its snapshot: drill into
// training and Fitbit history the snapshot only summarises, and rewrite its
// own memory.

// The one tool that shows something rather than reading or saving. The chat
// route handles it itself, through showPlan below.
export const PLAN_TOOL = "show_plan"

export const COACH_TOOLS: Anthropic.Tool[] = [
  {
    name: "get_exercise_history",
    description:
      "Every logged set of one exercise over a recent window, grouped by day, oldest first. Use it for trend questions — whether a lift is progressing, stalling or dropping — since the snapshot only shows the PR and the last date trained.",
    input_schema: {
      type: "object",
      properties: {
        exercise_name: {
          type: "string",
          description: "The exercise name as it appears in the snapshot, e.g. 'Lat Pulldown Cable'.",
        },
        weeks: {
          type: "integer",
          description: "How many weeks back to look. Defaults to 12.",
        },
      },
      required: ["exercise_name"],
    },
  },
  {
    name: "get_session",
    description:
      "Every set of one workout session, in the order performed, with its notes. Takes the session id shown in the snapshot or returned by list_sessions.",
    input_schema: {
      type: "object",
      properties: {
        session_id: { type: "string", description: "The session's id (a UUID)." },
      },
      required: ["session_id"],
    },
  },
  {
    name: "list_sessions",
    description:
      "Workout sessions newest first, one summary each with its id. Use it to reach sessions older than the few listed in the snapshot.",
    input_schema: {
      type: "object",
      properties: {
        limit: { type: "integer", description: "How many sessions to return. Defaults to 20, max 50." },
      },
    },
  },
  {
    name: "get_health_days",
    description:
      "Fitbit data for a run of consecutive days, newest first: food logged (calories, protein, carbs, fat), steps, active minutes and that morning's sleep. Use it for days older than the ones in the snapshot's Health section.",
    input_schema: {
      type: "object",
      properties: {
        end_date: {
          type: "string",
          description: "The last day of the range, as YYYY-MM-DD. Defaults to today.",
        },
        days: {
          type: "integer",
          description: `How many days, counting back from end_date. Defaults to 7, max ${HEALTH_DAYS_MAX}.`,
        },
      },
    },
  },
  {
    name: "update_memory",
    description:
      "Replace your memory document about this person. Call it when they share something durable the training data can't show: injuries, schedule, equipment, preferences, deadlines, plans you agreed on. Send the complete updated document — anything you leave out is forgotten.",
    input_schema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: `The full memory document as short plain-text notes, at most ${MEMORY_MAX_CHARS} characters.`,
        },
      },
      required: ["content"],
    },
  },
  {
    name: PLAN_TOOL,
    description:
      "Show a workout as a card above your reply. Use it whenever you propose exercises to do — a next session, a routine, or replacements for an exercise — instead of writing the sets out as text. Call it once per reply, then explain the reasoning in text without repeating the list.",
    input_schema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "A short name for the card, e.g. 'Next Chest & Bis' or 'Preacher curl replacements'.",
        },
        exercises: {
          type: "array",
          description: "The exercises in the order to do them, at most 12.",
          items: {
            type: "object",
            properties: {
              name: {
                type: "string",
                description:
                  "The exercise name exactly as it appears in the snapshot when it's one of theirs; otherwise the common name of the new exercise.",
              },
              sets: { type: "integer", description: "How many working sets." },
              reps: { type: "string", description: "Target reps per set, e.g. '8' or '8-10'." },
              weight_lb: {
                type: "number",
                description:
                  "Target load in pounds, based on what they've actually lifted. Leave out for bodyweight or when there's no history to base it on.",
              },
              note: {
                type: "string",
                description: "A few words of cue or reason, e.g. 'beat last week's 47.5 × 6'. Optional.",
              },
            },
            required: ["name", "sets", "reps"],
          },
        },
      },
      required: ["title", "exercises"],
    },
  },
]

const inputs = {
  get_exercise_history: z.object({
    exercise_name: z.string().trim().min(1),
    weeks: z.number().int().min(1).max(260).default(12),
  }),
  get_session: z.object({ session_id: z.string() }),
  list_sessions: z.object({ limit: z.number().int().min(1).max(50).default(20) }),
  get_health_days: z.object({
    end_date: z.iso.date().optional(),
    days: z.number().int().min(1).max(HEALTH_DAYS_MAX).default(7),
  }),
  update_memory: z.object({ content: z.string().max(MEMORY_MAX_CHARS) }),
  show_plan: z.object({
    title: z.string().trim().min(1).max(60),
    exercises: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(60),
          sets: z.number().int().min(1).max(10),
          reps: z.string().trim().min(1).max(12),
          weight_lb: z.number().min(0).max(2000).optional(),
          note: z.string().trim().max(80).optional(),
        }),
      )
      .min(1)
      .max(12),
  }),
}

// Runs a show_plan call: the card to show, and what to tell the model. The
// plan is the coach's own, so the only thing checked against the database is
// which exercises are already in the library.
export async function showPlan(
  call: Anthropic.ToolUseBlock,
): Promise<{ component: CoachComponent | null; result: Anthropic.ToolResultBlockParam }> {
  try {
    const { title, exercises } = inputs.show_plan.parse(call.input)

    const { data, error } = await supabaseAdmin
      .from("exercises")
      .select("name")
      .eq("user_id", await dataUserId())
    if (error) throw new Error(error.message)

    // Matched loosely on case, shown as the library spells it.
    const library = new Map(data.map((e) => [e.name.toLowerCase(), e.name]))

    return {
      component: {
        name: "plan_card",
        props: {
          title,
          exercises: exercises.map((e) => {
            const known = library.get(e.name.toLowerCase())
            return {
              name: known ?? e.name,
              inLibrary: known !== undefined,
              sets: e.sets,
              reps: e.reps,
              weight: e.weight_lb ? `${e.weight_lb} lb` : null,
              note: e.note || null,
            }
          }),
        },
      },
      result: { type: "tool_result", tool_use_id: call.id, content: "The plan card is on screen." },
    }
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? `Invalid input: ${z.prettifyError(error)}`
        : error instanceof Error
          ? error.message
          : "Tool failed"
    return {
      component: null,
      result: { type: "tool_result", tool_use_id: call.id, is_error: true, content: message },
    }
  }
}

// Runs one tool call and hands back the block to return to the model. A
// failure goes back as an error result rather than throwing, so the model can
// correct itself or tell the user.
export async function runTool(call: Anthropic.ToolUseBlock): Promise<Anthropic.ToolResultBlockParam> {
  try {
    return { type: "tool_result", tool_use_id: call.id, content: await execute(call) }
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? `Invalid input: ${z.prettifyError(error)}`
        : error instanceof Error
          ? error.message
          : "Tool failed"
    return { type: "tool_result", tool_use_id: call.id, is_error: true, content: message }
  }
}

async function execute(call: Anthropic.ToolUseBlock): Promise<string> {
  switch (call.name) {
    case "get_exercise_history": {
      const { exercise_name, weeks } = inputs.get_exercise_history.parse(call.input)
      return exerciseHistory(exercise_name, weeks)
    }
    case "get_session": {
      const { session_id } = inputs.get_session.parse(call.input)
      const session = await getSession(session_id)
      if (!session) return "No session with that id."
      return sessionDetail(session)
    }
    case "list_sessions": {
      const { limit } = inputs.list_sessions.parse(call.input)
      const sessions = await getRecentSessions(limit)
      if (sessions.length === 0) return "No sessions logged yet."
      return sessions.flatMap(sessionLines).join("\n")
    }
    case "get_health_days": {
      const { end_date, days } = inputs.get_health_days.parse(call.input)
      const health = await getHealthDays(days, end_date)
      if (!health) return "Fitbit data is unavailable right now — not connected or unreachable."
      return health.map(healthLine).join("\n")
    }
    case "update_memory": {
      const { content } = inputs.update_memory.parse(call.input)
      await saveMemory(content.trim())
      return "Memory saved."
    }
    default:
      throw new Error(`Unknown tool: ${call.name}`)
  }
}

type LiftRow = {
  weight_lb: string | number
  reps: number
  estimated_1rm: string | number
  performed_at: string
}

async function exerciseHistory(name: string, weeks: number): Promise<string> {
  const { data: catalog, error: catalogError } = await supabaseAdmin
    .from("exercises")
    .select("id, name, counts_bodyweight")
    .eq("user_id", await dataUserId())
    .order("name")

  if (catalogError) throw new Error(catalogError.message)

  // Exact name first; otherwise a single partial match is unambiguous enough.
  const wanted = name.toLowerCase()
  const partial = catalog.filter((e) => e.name.toLowerCase().includes(wanted))
  const exercise =
    catalog.find((e) => e.name.toLowerCase() === wanted) ??
    (partial.length === 1 ? partial[0] : undefined)

  if (!exercise) {
    const options = (partial.length > 1 ? partial : catalog).map((e) => e.name).join(", ")
    return `No single exercise matches "${name}". Exercises: ${options}`
  }

  const since = new Date(Date.now() - weeks * 7 * 86_400_000).toISOString()
  const { data, error } = await supabaseAdmin
    .from("logged_lifts")
    .select("weight_lb, reps, estimated_1rm, performed_at")
    .eq("user_id", await dataUserId())
    .eq("exercise_id", exercise.id)
    .gte("performed_at", since)
    .order("performed_at")
    .order("set_number")

  if (error) throw new Error(error.message)

  const lifts = data as unknown as LiftRow[]
  if (lifts.length === 0) return `${exercise.name}: no sets logged in the last ${weeks} weeks.`

  const byDay = new Map<string, LiftRow[]>()
  for (const lift of lifts) {
    const key = day(lift.performed_at)
    const group = byDay.get(key)
    if (group) group.push(lift)
    else byDay.set(key, [lift])
  }

  return [
    `${exercise.name} — last ${weeks} weeks, oldest first (load × reps)`,
    ...[...byDay.entries()].map(([date, sets]) => {
      const best = Math.max(...sets.map((s) => Number(s.estimated_1rm)))
      const list = sets
        .map((s) => `${formatLoad(Number(s.weight_lb), exercise.counts_bodyweight)} × ${s.reps}`)
        .join(", ")
      return `${date}: ${list} — best est. 1RM ${Math.round(best * 10) / 10} lb`
    }),
  ].join("\n")
}
