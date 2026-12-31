import type { Meta, StoryObj } from "@storybook/nextjs-vite"

const radii = [
  { cls: "rounded-sm", px: "6", use: "Badge, kbd, tab pill, select items, xs/sm buttons" },
  { cls: "rounded-lg", px: "10", use: "Buttons, inputs, selects, tabs track, chips" },
  { cls: "rounded-xl", px: "14", use: "Cards, list rows, dialogs, CTA buttons" },
  { cls: "rounded-2xl", px: "18", use: "Bottom sheets, floating bars, chat bubble" },
  { cls: "rounded-full", px: "—", use: "Pills, avatars, circular icon buttons" },
]

function Radius() {
  return (
    <div className="flex flex-wrap gap-6">
      {radii.map((r) => (
        <div key={r.cls} className="flex w-40 flex-col gap-2">
          <div className={`size-24 border border-border bg-bg-1 shadow-elev-1 ${r.cls}`} />
          <span className="font-mono text-small text-primary-text">{r.cls}</span>
          <span className="text-small text-muted-foreground">{r.px} px</span>
          <span className="text-small text-text-tertiary">{r.use}</span>
        </div>
      ))}
    </div>
  )
}

const meta = { title: "Foundations/Radius", component: Radius } satisfies Meta<typeof Radius>
export default meta
export const Steps: StoryObj<typeof meta> = {}
