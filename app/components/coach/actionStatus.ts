import type { ProposedAction } from "@/lib/chat/types"

export function describeAction({ status, outcome }: ProposedAction) {
  switch (status) {
    case "pending":
      return "Nothing changes until you confirm."
    case "running":
      return "This was started, but may not have finished. Check whether it changed before asking again."
    case "done":
      return `Done. ${outcome ?? ""}`
    case "cancelled":
      return "Cancelled. Nothing was changed."
    case "failed":
      return `That didn't work. ${outcome ?? ""}`
  }
}
