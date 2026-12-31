import type { Preview } from "@storybook/nextjs-vite"
import { withThemeByDataAttribute } from "@storybook/addon-themes"
import { ibmPlexMono, ibmPlexSans } from "@/app/fonts"
import "@/app/globals.css"

// The font variables live on <html> in the app, so set them there too.
if (typeof document !== "undefined") {
  document.documentElement.classList.add(ibmPlexSans.variable, ibmPlexMono.variable, "antialiased")
}

const preview: Preview = {
  parameters: {
    layout: "padded",
    backgrounds: { disable: true },
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    nextjs: { appDirectory: true },
  },
  decorators: [
    withThemeByDataAttribute({
      themes: { dark: "dark", light: "light" },
      defaultTheme: "dark",
      attributeName: "data-theme",
      parentSelector: "html",
    }),
  ],
}

export default preview
