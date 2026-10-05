import { createCn } from "cn/config"

// The type scale from globals.css. Unregistered, cn reads `text-caption` as a
// text color and drops whichever of `text-caption` / `text-muted-foreground`
// comes first.
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["pr", "h1", "h2", "card-title", "heading-sm", "chat", "paragraph", "caption"] },
        {
          text: [
            "dash-display",
            "dash-metric",
            "dash-h2",
            "dash-kpi",
            "dash-h3",
            "dash-lead",
            "dash-body",
            "dash-small",
            "dash-caption",
            "dash-eyebrow",
            "dash-tag",
          ],
        },
      ],
    },
  },
})
