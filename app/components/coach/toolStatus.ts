const TOOL_STATUS: Record<string, string> = {
  create_exercise: "Preparing a preview…",
  get_health_days: "Checking your Fitbit data…",
  show_plan: "Writing your plan…",
  update_notes: "Updating my notes…",
}

export function toolStatus(toolName: string) {
  return TOOL_STATUS[toolName] ?? "Checking your training log…"
}
