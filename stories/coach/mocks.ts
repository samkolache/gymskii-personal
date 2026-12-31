import type { ChatHistoryState, ChatMessage } from "@/app/components/coach/types"
import { exerciseTrend, planCard, prTable, statTiles } from "../registry/mocks"

// A short conversation covering the cases the chat has to handle.

export const userMessage: ChatMessage = {
  id: "m1",
  role: "user",
  content: "How's my incline press going?",
  components: [],
}

export const cardReply: ChatMessage = {
  id: "m2",
  role: "assistant",
  content: "It's climbing. Your best set went from 45 lb × 8 to 52.5 lb × 8 in eight weeks.",
  components: [{ name: "exercise_trend", props: exerciseTrend }],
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
}

export const planReply: ChatMessage = {
  id: "m6",
  role: "assistant",
  content: "This keeps your incline work first, while you're fresh.",
  components: [{ name: "plan_card", props: planCard }],
}

export const longWordMessage: ChatMessage = {
  id: "m3",
  role: "user",
  content: `Let's g${"o".repeat(120)}! What should I do next session?`,
  components: [],
}

export const longReply: ChatMessage = {
  id: "m4",
  role: "assistant",
  content: `Stay at 52.5 lb and aim for 3 sets of 8 before you add weight. You've hit 8 reps once at that load, so the goal is to repeat it across every set.

Start with incline while you're fresh, then move to overhead press. You've been at 95 lb × 6 there for two sessions, so try for one more rep instead of more weight.

If your shoulder feels off, swap overhead press for landmine press and keep the reps around 10.`,
  components: [],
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
