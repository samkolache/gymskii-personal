import type Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"
import { dataUserId } from "@/lib/auth"
import { day, formatLoad, healthLine, sessionDetail, sessionLines } from "@/lib/coach/snapshot"
import { MEMORY_MAX_CHARS, saveMemory } from "@/lib/coach/store"
import { getHealthDays, HEALTH_DAYS_MAX } from "@/lib/health"
import { supabaseAdmin } from "@/lib/supabase/server"
import { getRecentSessions, getSession } from "@/lib/workout-history"

const HISTORY_SET_LIMIT = 500

type Tool = {
  name: string
  description: string
  schema: z.ZodType
  run: (input: unknown) => Promise<string>
}

function defineTool<Schema extends z.ZodType>(tool: {
  name: string
  description: string
  schema: Schema
  run: (input: z.output<Schema>) => Promise<string>
}): Tool {
  return { ...tool, run: async (input) => tool.run(tool.schema.parse(input)) }
}

const tools: Tool[] = [
  defineTool({
    name: "get_exercise_history",
    description:
      "Every logged set of one exercise, grouped by day, newest first. Use it to see whether an exercise is improving, stuck or dropping.",
    schema: z.object({
      exercise_name: z
        .string()
        .trim()
        .min(1)
        .describe("The exercise name as written in the training summary."),
      weeks: z.number().int().min(1).max(520).default(12).describe("How many weeks back to look."),
    }),
    run: ({ exercise_name, weeks }) => exerciseHistory(exercise_name, weeks),
  }),
  defineTool({
    name: "get_session",
    description: "Every set of one workout session, in the order performed, with its notes.",
    schema: z.object({
      session_id: z.string().describe("The id from the training summary or list_sessions."),
    }),
    run: async ({ session_id }) => {
      const session = await getSession(session_id)
      return session ? sessionDetail(session) : "No session has that id."
    },
  }),
  defineTool({
    name: "list_sessions",
    description:
      "Workout sessions, newest first, each with its id and the top set of every exercise. Use it to find sessions older than the ones in the training summary. Set the dates to look at one day or period. Sets logged outside a session aren't listed here, but get_exercise_history includes them.",
    schema: z.object({
      from_date: z.iso.date().optional().describe("The first day to include, as YYYY-MM-DD."),
      to_date: z.iso.date().optional().describe("The last day to include, as YYYY-MM-DD."),
      limit: z.number().int().min(1).max(50).default(20).describe("The most sessions to return."),
    }),
    run: ({ from_date, to_date, limit }) => sessionList(limit, from_date, to_date),
  }),
  defineTool({
    name: "get_health_days",
    description:
      "Fitbit data for a run of days, newest first: food logged, steps, active minutes and sleep. Use it for days that aren't in the training summary. Zero steps usually means nothing was recorded. Sleep from more than a few months ago may be missing.",
    schema: z.object({
      end_date: z.iso
        .date()
        .optional()
        .describe("The last day of the run, as YYYY-MM-DD. Leave out for today."),
      days: z
        .number()
        .int()
        .min(1)
        .max(HEALTH_DAYS_MAX)
        .default(7)
        .describe("How many days, counting back from end_date."),
    }),
    run: async ({ end_date, days }) => {
      const health = await getHealthDays(days, end_date)
      return health
        ? health.map(healthLine).join("\n")
        : "Fitbit data is unavailable. It isn't connected or couldn't be reached."
    },
  }),
  defineTool({
    name: "update_notes",
    description:
      "Replace your notes about the user. The notes are carried into every new chat. Send the full updated notes, because anything left out is forgotten.",
    schema: z.object({
      content: z
        .string()
        .trim()
        .max(MEMORY_MAX_CHARS)
        .describe("All of the notes, as short lines of plain text."),
    }),
    run: async ({ content }) => {
      await saveMemory(content)
      return "Notes saved."
    },
  }),
]

export const toolDefinitions: Anthropic.Tool[] = tools.map(({ name, description, schema }) => ({
  name,
  description,
  input_schema: z.toJSONSchema(schema, { io: "input" }) as Anthropic.Tool.InputSchema,
}))

export async function runTool(call: Anthropic.ToolUseBlock): Promise<Anthropic.ToolResultBlockParam> {
  const result = { type: "tool_result" as const, tool_use_id: call.id }

  try {
    const tool = tools.find(({ name }) => name === call.name)
    if (!tool) return { ...result, is_error: true, content: `There is no tool named ${call.name}.` }
    return { ...result, content: await tool.run(call.input) }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ...result, is_error: true, content: `Invalid input: ${z.prettifyError(error)}` }
    }
    console.error(`Coach tool ${call.name} failed:`, error)
    return { ...result, is_error: true, content: "The tool failed, so there is no result." }
  }
}

async function sessionList(limit: number, from?: string, to?: string) {
  const sessions = (await getRecentSessions()).filter((session) => {
    const date = day(session.performedAt)
    return (!from || date >= from) && (!to || date <= to)
  })
  if (sessions.length === 0) return "No sessions found."

  const shown = sessions.slice(0, limit)
  return [
    `Showing ${shown.length} of ${sessions.length} sessions.`,
    ...shown.flatMap(sessionLines),
  ].join("\n")
}

async function findExercise(name: string) {
  const { data, error } = await supabaseAdmin
    .from("exercises")
    .select("id, name, counts_bodyweight")
    .eq("user_id", await dataUserId())
    .order("name")

  if (error) throw new Error(error.message)

  const wanted = name.toLowerCase()
  const exact = data.find((exercise) => exercise.name.toLowerCase() === wanted)
  const similar = data.filter((exercise) => exercise.name.toLowerCase().includes(wanted))

  return {
    exercise: exact ?? (similar.length === 1 ? similar[0] : null),
    options: similar.length > 0 ? similar : data,
  }
}

async function exerciseHistory(name: string, weeks: number) {
  const { exercise, options } = await findExercise(name)
  if (!exercise) {
    return `No single exercise matches "${name}". Choose from: ${options.map((e) => e.name).join(", ")}`
  }

  const since = new Date()
  since.setDate(since.getDate() - weeks * 7)

  const { data: sets, error } = await supabaseAdmin
    .from("logged_lifts")
    .select("weight_lb, reps, estimated_1rm, performed_at")
    .eq("user_id", await dataUserId())
    .eq("exercise_id", exercise.id)
    .gte("performed_at", since.toISOString())
    .order("performed_at", { ascending: false })
    .order("set_number", { ascending: false })
    .limit(HISTORY_SET_LIMIT)

  if (error) throw new Error(error.message)
  if (sets.length === 0) return `${exercise.name}: no sets logged in the last ${weeks} weeks.`

  const setsByDay = Map.groupBy(sets, (set) => day(set.performed_at))
  const lines = Array.from(setsByDay, ([date, daySets]) => {
    const list = daySets
      .map((set) => `${formatLoad(Number(set.weight_lb), exercise.counts_bodyweight)} × ${set.reps}`)
      .reverse()
    const best = Math.max(...daySets.map((set) => Number(set.estimated_1rm)))
    return `${date}: ${list.join(", ")} (best estimated 1RM ${best.toFixed(1)} lb)`
  })

  return [
    `${exercise.name}, last ${weeks} weeks, newest first (weight × reps)`,
    ...lines,
    ...(sets.length === HISTORY_SET_LIMIT ? ["Older sets were left out."] : []),
  ].join("\n")
}
