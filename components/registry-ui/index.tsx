import type { CoachComponent } from "@/lib/coach/components"
import { ExerciseTrend } from "./ExerciseTrend"
import { HealthWeek } from "./HealthWeek"
import { MemoryCard } from "./MemoryCard"
import { MuscleCoverage } from "./MuscleCoverage"
import { NutritionDay } from "./NutritionDay"
import { PlanCard } from "./PlanCard"
import { PrTable } from "./PrTable"
import { ProfileCard } from "./ProfileCard"
import { SessionCard } from "./SessionCard"
import { SessionCompare } from "./SessionCompare"
import { SessionList } from "./SessionList"
import { StatTiles } from "./StatTiles"
import { TemplateCard } from "./TemplateCard"

// Every card the coach can show. The router picks a name (or, for the plan,
// the coach does), the server fills in the props, and this is the only place
// a name becomes a component.
export function CoachComponentView({ component }: { component: CoachComponent }) {
  switch (component.name) {
    case "exercise_trend":
      return <ExerciseTrend {...component.props} />
    case "session_card":
      return <SessionCard {...component.props} />
    case "session_compare":
      return <SessionCompare {...component.props} />
    case "session_list":
      return <SessionList {...component.props} />
    case "pr_table":
      return <PrTable {...component.props} />
    case "muscle_coverage":
      return <MuscleCoverage {...component.props} />
    case "template_card":
      return <TemplateCard {...component.props} />
    case "stat_tiles":
      return <StatTiles {...component.props} />
    case "nutrition_day":
      return <NutritionDay {...component.props} />
    case "health_week":
      return <HealthWeek {...component.props} />
    case "profile_card":
      return <ProfileCard {...component.props} />
    case "memory_card":
      return <MemoryCard {...component.props} />
    case "plan_card":
      return <PlanCard {...component.props} />
    default:
      // A card saved by a newer version of the app.
      return null
  }
}
