import type { Meta, StoryObj } from "@storybook/nextjs-vite"

const scale = [
  { cls: "text-display", spec: "28–40 fluid / 1.1 · -0.03em", use: "Hero greeting", sample: "Morning, Sam" },
  { cls: "text-pr font-mono", spec: "40/48 · -0.02em", use: "PR readouts", sample: "225 × 5" },
  { cls: "text-metric font-mono", spec: "32/36 · -0.02em", use: "Big dashboard stat", sample: "7h 02m" },
  { cls: "text-h1 font-semibold", spec: "24/28 · -0.01em", use: "Page title, KPI — h1", sample: "Progress" },
  { cls: "text-h2 font-semibold", spec: "20/24", use: "Section title — h2", sample: "This week" },
  { cls: "text-card-title font-semibold", spec: "18/24", use: "Card title — h3", sample: "Push day" },
  { cls: "text-heading-sm font-semibold", spec: "16/20", use: "Small heading — h4–h6", sample: "Incline dumbbell press" },
  { cls: "text-paragraph", spec: "16/24", use: "Body copy", sample: "Bump the incline by 2.5 lb next session." },
  { cls: "text-caption", spec: "14/20", use: "Secondary text, list rows", sample: "14 sets · 62 min" },
  { cls: "text-small", spec: "12/16", use: "Meta, timestamps, axis labels", sample: "Sun, Sep 28" },
  { cls: "text-micro", spec: "11/16", use: "Tags", sample: "Chest" },
  { cls: "eyebrow", spec: "micro · mono 500 · uppercase · 0.08em", use: "Card eyebrows", sample: "Sleep" },
  { cls: "label", spec: "small · 500 · uppercase · wider", use: "Form and section labels", sample: "Exercise" },
]

function Typography() {
  return (
    <div className="flex flex-col divide-y divide-divider">
      {scale.map((s) => (
        <div key={s.cls} className="grid grid-cols-1 gap-2 py-4 md:grid-cols-[14rem_1fr]">
          <div className="flex flex-col">
            <span className="font-mono text-small text-primary-text">{s.cls}</span>
            <span className="text-small text-muted-foreground">{s.spec}</span>
            <span className="text-small text-text-tertiary">{s.use}</span>
          </div>
          <div className={s.cls}>{s.sample}</div>
        </div>
      ))}
    </div>
  )
}

const meta = { title: "Foundations/Typography", component: Typography } satisfies Meta<typeof Typography>
export default meta
export const TypeScale: StoryObj<typeof meta> = {}
