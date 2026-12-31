import { createCn } from "cn/config"

// The type scale from globals.css. Unregistered, cn reads `text-caption` as a
// text color and drops whichever of `text-caption` / `text-muted-foreground`
// comes first. `eyebrow` and `label` set a size too, so they're in the group
// to replace a component's default `text-sm` instead of losing to it.
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display",
            "pr",
            "metric",
            "h1",
            "h2",
            "card-title",
            "heading-sm",
            "paragraph",
            "caption",
            "small",
            "micro",
          ],
        },
        "eyebrow",
        "label",
      ],
      // Unregistered, cn reads these as shadow colors and keeps them next to
      // a `shadow-none` override.
      shadow: [{ shadow: ["glow-primary", "glow-primary-hover"] }],
    },
  },
})
