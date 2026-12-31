import type { Meta, StoryObj } from "@storybook/nextjs-vite"

function Elevation() {
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h2>Elevation</h2>
        <p className="text-caption text-muted-foreground">Each level nests in the one below. Never skip a level.</p>
        <div className="rounded-xl bg-bg-0 p-6">
          <span className="eyebrow text-text-tertiary">Page · bg-bg-0</span>
          <div className="mt-3 rounded-xl border border-border bg-bg-1 p-5 shadow-elev-1">
            <span className="eyebrow text-text-tertiary">Card · bg-bg-1 · shadow-elev-1</span>
            <div className="mt-3 rounded-lg bg-bg-2 p-4 shadow-elev-2">
              <span className="eyebrow text-text-tertiary">Raised · bg-bg-2 · shadow-elev-2</span>
              <div className="mt-3 rounded-lg bg-bg-3 p-4 shadow-elev-3">
                <span className="eyebrow text-text-tertiary">Popover · bg-bg-3 · shadow-elev-3</span>
              </div>
            </div>
          </div>
        </div>
        <div className="rounded-xl bg-bg-chrome p-4">
          <span className="eyebrow text-text-tertiary">Sunken chrome · bg-bg-chrome</span>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2>Gradients</h2>
        <p className="text-caption text-muted-foreground">Max 1–2 per screen, on CTAs and featured surfaces only.</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Tile cls="bg-grad-depth border border-border" label="bg-grad-depth" />
          <Tile cls="bg-bg-1 border border-border" overlay="bg-grad-glass" label="bg-grad-glass (over bg-1)" />
          <Tile cls="bg-grad-primary" label="bg-grad-primary" dark />
          <Tile cls="bg-grad-primary-hover" label="bg-grad-primary-hover" dark />
          <Tile cls="bg-grad-ai" label="bg-grad-ai" dark />
          <Tile cls="bg-bg-1 border border-border" overlay="bg-grad-spotlight" label="bg-grad-spotlight (over bg-1)" />
        </div>
      </section>
    </div>
  )
}

function Tile({ cls, overlay, label, dark }: { cls: string; overlay?: string; label: string; dark?: boolean }) {
  return (
    <div className={`relative flex h-28 items-end overflow-hidden rounded-xl p-3 ${cls}`}>
      {overlay && <div className={`absolute inset-0 ${overlay}`} />}
      <span className={`relative font-mono text-small ${dark ? "text-primary-foreground" : "text-foreground"}`}>
        {label}
      </span>
    </div>
  )
}

const meta = { title: "Foundations/Elevation & gradients", component: Elevation } satisfies Meta<typeof Elevation>
export default meta
export const Surfaces: StoryObj<typeof meta> = {}
