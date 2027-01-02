"use client"

import { useId, useRef } from "react"
import { ArrowRight, Ban, Check, CircleHelp, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CARD } from "@/components/registry-ui/styles"
import { cn } from "@/lib/utils"
import { describeAction } from "./actionStatus"
import type { ActionDecision, ProposedAction } from "./types"

type ActionCardProps = {
  action: ProposedAction
  message?: string
  disabled?: boolean
  onDecide?: (decision: ActionDecision) => void
}

const STATUS_ICONS = {
  pending: null,
  running: <CircleHelp aria-hidden="true" className="text-warning" />,
  done: <Check aria-hidden="true" className="text-success" />,
  cancelled: <Ban aria-hidden="true" className="text-muted-foreground" />,
  failed: <TriangleAlert aria-hidden="true" className="text-danger" />,
}

export function ActionCard({ action, message, disabled = false, onDecide }: ActionCardProps) {
  const titleId = useId()
  const cardRef = useRef<HTMLElement>(null)
  const { title, rows } = action.preview

  function decide(decision: ActionDecision) {
    cardRef.current?.focus({ preventScroll: true })
    onDecide?.(decision)
  }

  return (
    <section
      ref={cardRef}
      tabIndex={-1}
      aria-labelledby={titleId}
      className={cn(CARD, "outline-none focus-visible:ring-2 focus-visible:ring-ring")}
    >
      <header className="flex flex-col gap-1 border-b border-divider p-4">
        <p className="eyebrow text-ai-purple">Proposed change</p>
        <h4 id={titleId} className="wrap-anywhere">{title}</h4>
      </header>

      <dl className="px-4 py-1.5 text-caption">
        {rows.map(({ label, value, before }, index) => (
          <div key={index} className="flex justify-between gap-4 py-2">
            <dt className="max-w-1/2 shrink-0 text-muted-foreground wrap-anywhere">{label}</dt>
            <dd className="min-w-0 text-right whitespace-pre-line wrap-anywhere">
              {before !== undefined && (
                <>
                  <span className="sr-only">Changes from </span>
                  <span className="text-muted-foreground line-through">{before}</span>
                  <ArrowRight aria-hidden="true" className="mx-1.5 inline size-3.5 text-muted-foreground" />
                  <span className="sr-only"> to </span>
                </>
              )}
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-3 border-t border-divider p-4">
        <p className="flex items-start gap-2 text-caption [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
          {STATUS_ICONS[action.status]}
          <span className="min-w-0 wrap-anywhere">{message ?? describeAction(action)}</span>
        </p>
        {action.status === "pending" && onDecide && (
          <div className="flex gap-2">
            <Button variant="outline" className="h-11 flex-1" aria-describedby={titleId} disabled={disabled} onClick={() => decide("cancel")}>
              Cancel
            </Button>
            <Button className="h-11 flex-1" aria-describedby={titleId} disabled={disabled} onClick={() => decide("confirm")}>
              Confirm
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}
