"use client"

import { useEffect } from "react"
import "./globals.css"
import { ErrorScreen } from "@/app/components/shared/ErrorScreen"
import { ibmPlexMono, ibmPlexSans } from "@/app/fonts"

// Catches a failure in the root layout itself, which error.tsx sits below.
// It replaces the layout, so it brings its own document, styles and fonts.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html
      lang="en"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} h-full antialiased`}
      data-theme="dark"
      suppressHydrationWarning
    >
      <head>
        <title>gymskii</title>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`,
          }}
        />
      </head>
      <body>
        <ErrorScreen />
      </body>
    </html>
  )
}
