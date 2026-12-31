import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Swatch } from "./Swatch"

const groups: { title: string; swatches: { token: string; utility: string; role: string }[] }[] = [
  {
    title: "Surfaces",
    swatches: [
      { token: "--bg-chrome", utility: "bg-bg-chrome", role: "Sunken chrome" },
      { token: "--bg-0", utility: "bg-bg-0", role: "Elevation 0 — page" },
      { token: "--bg-1", utility: "bg-bg-1", role: "Elevation 1 — card" },
      { token: "--bg-2", utility: "bg-bg-2", role: "Elevation 2 — hover / raised" },
      { token: "--bg-3", utility: "bg-bg-3", role: "Elevation 3 — modal / popover" },
      { token: "--surface-2", utility: "bg-surface-2", role: "Surface 2 — tabs track" },
      { token: "--surface-3", utility: "bg-surface-3", role: "Surface 3 — selected tab pill" },
    ],
  },
  {
    title: "Borders",
    swatches: [
      { token: "--border", utility: "border-border", role: "Border / divider" },
      { token: "--border-strong", utility: "border-border-strong", role: "Border strong" },
      { token: "--divider", utility: "border-divider", role: "Divider" },
      { token: "--border-subtle", utility: "border-border-subtle", role: "Border subtle" },
    ],
  },
  {
    title: "Text",
    swatches: [
      { token: "--fg-primary", utility: "text-foreground", role: "Text primary" },
      { token: "--fg-secondary", utility: "text-muted-foreground", role: "Text secondary" },
      { token: "--fg-tertiary", utility: "text-text-tertiary", role: "Text tertiary" },
    ],
  },
  {
    title: "Brand & status",
    swatches: [
      { token: "--primary", utility: "bg-primary", role: "Primary" },
      { token: "--primary-hover", utility: "hover:bg-primary-hover", role: "Primary hover" },
      { token: "--primary-active", utility: "active:bg-primary-active", role: "Primary active" },
      { token: "--primary-subtle", utility: "bg-primary-subtle", role: "Primary subtle" },
      { token: "--success", utility: "bg-success", role: "Success" },
      { token: "--warning", utility: "bg-warning", role: "Warning" },
      { token: "--danger", utility: "bg-danger", role: "Danger" },
      { token: "--ai-purple", utility: "bg-ai-purple", role: "AI purple" },
    ],
  },
  {
    title: "Charts",
    swatches: [1, 2, 3, 4, 5].map((n) => ({ token: `--chart-${n}`, utility: `chart-${n}`, role: `Chart ${n}` })),
  },
]

function Colors() {
  return (
    <div className="flex flex-col gap-8">
      {groups.map((g) => (
        <section key={g.title} className="flex flex-col gap-4">
          <h2>{g.title}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {g.swatches.map((s) => (
              <Swatch key={s.token} {...s} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

const meta = { title: "Foundations/Colors", component: Colors } satisfies Meta<typeof Colors>
export default meta
export const Palette: StoryObj<typeof meta> = {}
