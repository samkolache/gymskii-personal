const TOOL_STATUS: Record<string, string> = {
  add_workout_exercise: "Preparing a preview…",
  correct_set: "Preparing a preview…",
  create_exercise: "Preparing a preview…",
  create_workout: "Preparing a preview…",
  delete_exercise: "Preparing a preview…",
  delete_session: "Preparing a preview…",
  delete_workout: "Preparing a preview…",
  edit_exercise: "Preparing a preview…",
  get_health_days: "Checking your Fitbit data…",
  log_session: "Preparing a preview…",
  remove_workout_exercise: "Preparing a preview…",
  show_plan: "Writing your plan…",
  update_notes: "Updating my notes…",
}

export function toolStatus(toolName: string) {
  return TOOL_STATUS[toolName] ?? "Checking your training log…"
}
