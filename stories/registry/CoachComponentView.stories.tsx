import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { CoachComponentView } from "@/components/registry-ui"
import * as m from "./mocks"

// Every card the coach can render, stacked the way they'd appear in a chat.
function AllCards() {
  return (
    <div className="flex max-w-md flex-col gap-4">
      <CoachComponentView component={{ name: "stat_tiles", props: m.statTiles }} />
      <CoachComponentView component={{ name: "exercise_trend", props: m.exerciseTrend }} />
      <CoachComponentView component={{ name: "session_card", props: m.sessionCard }} />
      <CoachComponentView component={{ name: "session_compare", props: m.sessionCompare }} />
      <CoachComponentView component={{ name: "session_list", props: m.sessionList }} />
      <CoachComponentView component={{ name: "pr_table", props: m.prTable }} />
      <CoachComponentView component={{ name: "muscle_coverage", props: m.muscleCoverage }} />
      <CoachComponentView component={{ name: "template_card", props: m.templateCard }} />
      <CoachComponentView component={{ name: "nutrition_day", props: m.nutritionDay }} />
      <CoachComponentView component={{ name: "health_week", props: m.healthWeek }} />
      <CoachComponentView component={{ name: "profile_card", props: m.profileCard }} />
      <CoachComponentView component={{ name: "memory_card", props: m.memoryCard }} />
      <CoachComponentView component={{ name: "plan_card", props: m.planCard }} />
    </div>
  )
}

const meta = { title: "Coach cards/All cards", component: AllCards } satisfies Meta<typeof AllCards>
export default meta
export const Gallery: StoryObj<typeof meta> = {}
