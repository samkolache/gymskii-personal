import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

// One tinted pill; only the tone changes. Badges aren't interactive, so no states.
const badgeVariants = cva(
  "group/badge inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border px-2.5 py-0.5 text-caption font-semibold whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      tone: {
        // PRs everywhere
        primary: "border-primary-border bg-primary-subtle text-primary-text",
        // A PR beaten during a live workout
        success: "border-success/30 bg-success/25 text-success",
        // Quiet labels like "New"
        neutral: "border-border bg-bg-2 text-muted-foreground",
      },
    },
    defaultVariants: {
      tone: "primary",
    },
  }
)

function Badge({
  className,
  tone = "primary",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ tone }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      tone,
    },
  })
}

export { Badge, badgeVariants }
