import type { ChatHistoryState, ChatMessage, ProposedAction } from "@/app/components/coach/types"
import { exerciseTrend, planCard, prTable, statTiles } from "../registry/mocks"

// A short conversation covering the cases the chat has to handle.

export const userMessage: ChatMessage = {
  id: "m1",
  role: "user",
  content: "How's my incline press going?",
  components: [],
  actions: [],
}

export const cardReply: ChatMessage = {
  id: "m2",
  role: "assistant",
  content: "It's climbing. Your best set went from 45 lb × 8 to 52.5 lb × 8 in eight weeks.",
  components: [{ name: "exercise_trend", props: exerciseTrend }],
  actions: [],
}

export const cardsReply: ChatMessage = {
  id: "m5",
  role: "assistant",
  content: "Your presses are moving and your training is steady. Put your next push into legs.",
  components: [
    { name: "stat_tiles", props: statTiles },
    { name: "exercise_trend", props: exerciseTrend },
    { name: "pr_table", props: prTable },
  ],
  actions: [],
}

export const planReply: ChatMessage = {
  id: "m6",
  role: "assistant",
  content: "This keeps your incline work first, while you're fresh.",
  components: [{ name: "plan_card", props: planCard }],
  actions: [],
}

export const pendingAction: ProposedAction = {
  id: "a1",
  tool: "create_exercise",
  preview: {
    title: "Add an exercise",
    rows: [
      { label: "Name", value: "Cable Fly" },
      { label: "Muscle group", value: "Chest" },
      { label: "Equipment", value: "Cable" },
      { label: "Counts body weight", value: "No" },
    ],
  },
  status: "pending",
  outcome: null,
}

export const doneAction: ProposedAction = {
  ...pendingAction,
  status: "done",
  outcome: "Cable Fly is in your library.",
}

export const failedAction: ProposedAction = {
  ...pendingAction,
  status: "failed",
  outcome: 'You already have an exercise called "Cable Fly".',
}

export const editAction: ProposedAction = {
  id: "a2",
  tool: "edit_exercise",
  preview: {
    title: "Edit Cable Fly",
    rows: [
      { label: "Name", before: "Cable Fly", value: "Low Cable Fly" },
      { label: "Equipment", before: "Machine", value: "Cable" },
      { label: "Favorite", before: "No", value: "Yes" },
    ],
  },
  status: "pending",
  outcome: null,
}

export const deleteExerciseAction: ProposedAction = {
  id: "a3",
  tool: "delete_exercise",
  preview: {
    title: "Delete Cable Fly",
    rows: [
      { label: "Muscle group", value: "Chest" },
      { label: "Equipment", value: "Cable" },
      { label: "In workouts", value: "Push Day, Upper Body" },
    ],
  },
  status: "pending",
  outcome: null,
}

export const blockedDeleteAction: ProposedAction = {
  ...deleteExerciseAction,
  status: "failed",
  outcome: "Cable Fly has logged sets, so it can't be deleted.",
}

export const deleteWorkoutAction: ProposedAction = {
  id: "a4",
  tool: "delete_workout",
  preview: {
    title: "Delete the workout Push Day",
    rows: [
      { label: "Exercises in it", value: "Bench Press, Overhead Press, Cable Fly, Dips" },
      { label: "Logged sessions", value: "Kept, shown as Untitled workout" },
    ],
  },
  status: "pending",
  outcome: null,
}

export const logSessionAction: ProposedAction = {
  id: "a5",
  tool: "log_session",
  preview: {
    title: "Log a workout",
    rows: [
      { label: "Date", value: "Thu, Oct 8" },
      { label: "Duration", value: "45 min" },
      { label: "Bench Press", value: "3 sets of 135 lb × 8" },
      { label: "Total sets", value: "3" },
    ],
  },
  status: "pending",
  outcome: null,
}

export const loggedSessionAction: ProposedAction = {
  ...logSessionAction,
  status: "done",
  outcome: "Your workout is logged with 3 sets. 1 new PR.",
}

export const longSessionAction: ProposedAction = {
  ...logSessionAction,
  preview: {
    title: "Log a workout",
    rows: [
      { label: "Date", value: "Thu, Oct 8" },
      { label: "Duration", value: "Not given" },
      {
        label: "Bench Press",
        value: "1 set of 135 lb × 10\n1 set of 185 lb × 5\n3 sets of 205 lb × 5",
      },
      { label: "Incline Dumbbell Press", value: "4 sets of 55.12 lb × 10 (25\u00a0kg)" },
      { label: "Pull-ups", value: "2 sets of BW × 10\n2 sets of +25 lb × 6" },
      {
        label: "Single Arm Low to High Cable Fly on the Adjustable Machine by the Window",
        value: "3 sets of 17.5 lb × 15",
      },
      { label: "Lateral Raises", value: "4 sets of 20 lb × 15" },
      { label: "Triceps Pushdown", value: "3 sets of 60 lb × 12\n1 set of 40 lb × 20" },
      { label: "Total sets", value: "27" },
      { label: "Notes", value: "Left shoulder felt better than last week. Rested three minutes on bench." },
    ],
  },
}

export const deleteSessionAction: ProposedAction = {
  id: "a6",
  tool: "delete_session",
  preview: {
    title: "Delete a logged workout",
    rows: [
      { label: "Workout", value: "Push Day" },
      { label: "Started", value: "Oct 8, 2026, 6:15 PM" },
      { label: "Duration", value: "45 min" },
      { label: "Exercises", value: "Bench Press, Overhead Press, Lateral Raises" },
      { label: "Sets", value: "9" },
      { label: "PRs", value: "Corrected to match the sets that are left" },
    ],
  },
  status: "pending",
  outcome: null,
}

export const correctSetAction: ProposedAction = {
  id: "a7",
  tool: "correct_set",
  preview: {
    title: "Correct a set of Bench Press",
    rows: [
      { label: "Date", value: "Oct 8, 2026" },
      { label: "Set", value: "2 of 3 that day" },
      { label: "Weight", before: "225 lb", value: "125 lb" },
      { label: "Reps", value: "5" },
      { label: "This set is a PR", before: "Yes", value: "No" },
      { label: "Other PRs", value: "1 other set will become a PR." },
      {
        label: "Best est. 1RM",
        before: "262.5\u00a0lb (225 lb × 5)",
        value: "157.5\u00a0lb (135 lb × 5)",
      },
    ],
  },
  status: "pending",
  outcome: null,
}

export const correctedSetAction: ProposedAction = {
  ...correctSetAction,
  status: "done",
  outcome:
    "Your Bench Press set on Oct 8, 2026 is now 125 lb × 5. It's no longer a PR. 1 other set became a PR. Your best est. 1RM is 157.5\u00a0lb (135 lb × 5).",
}

export const correctIdenticalSetAction: ProposedAction = {
  ...correctSetAction,
  preview: {
    title: "Correct a set of Weighted Pull-ups",
    rows: [
      { label: "Date", value: "Oct 6, 2026" },
      { label: "Set", value: "3 of 3 that day" },
      { label: "Weight", before: "BW", value: "+22.05 lb (10\u00a0kg)" },
      { label: "Reps", before: "8", value: "6" },
      { label: "Same numbers that day", value: "2 other sets, not changed" },
      { label: "This set is a PR", before: "No", value: "Yes" },
      { label: "Other PRs", value: "2 other sets will stop being a PR." },
      { label: "Best est. 1RM", before: "228\u00a0lb (BW × 8)", value: "242.5\u00a0lb (+22.05 lb × 6)" },
    ],
  },
}

export const proposalQuestion: ChatMessage = {
  id: "m7",
  role: "user",
  content: "Add an exercise called Cable Fly",
  components: [],
  actions: [],
}

export const proposalReply: ChatMessage = {
  id: "m8",
  role: "assistant",
  content: "Cable Fly is ready for you to check. Press Confirm to add it to your library.",
  components: [],
  actions: [pendingAction],
}

export const longWordMessage: ChatMessage = {
  id: "m3",
  role: "user",
  content: `Let's g${"o".repeat(120)}! What should I do next session?`,
  components: [],
  actions: [],
}

export const longReply: ChatMessage = {
  id: "m4",
  role: "assistant",
  content: `Stay at 52.5 lb and aim for 3 sets of 8 before you add weight. You've hit 8 reps once at that load, so the goal is to repeat it across every set.

Start with incline while you're fresh, then move to overhead press. You've been at 95 lb × 6 there for two sessions, so try for one more rep instead of more weight.

If your shoulder feels off, swap overhead press for landmine press and keep the reps around 10.`,
  components: [],
  actions: [],
}

export const conversation: ChatMessage[] = [userMessage, cardReply, longWordMessage, longReply]

export const longConversation: ChatMessage[] = [1, 2, 3].flatMap((turn) =>
  conversation.map((message) => ({ ...message, id: `${message.id}-${turn}` })),
)

export const chatHistory: ChatHistoryState = {
  status: "ready",
  error: null,
  conversations: [
    { id: "c1", title: "What should I focus on next session?", updatedAt: "2026-12-30T18:00:00Z" },
    { id: "c2", title: "How's my incline press going?", updatedAt: "2026-12-28T18:00:00Z" },
    {
      id: "c3",
      title: "I slept badly this week and my shoulder feels tight, should I still train tomorrow",
      updatedAt: "2026-12-21T18:00:00Z",
    },
  ],
}
