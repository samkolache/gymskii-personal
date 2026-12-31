"use client"

import { useEffect, useState } from "react"

// Reads a CSS variable off <html> so the value shown follows the theme toggle.
export function useCssVar(name: string) {
  const [value, setValue] = useState("")
  useEffect(() => {
    const read = () => setValue(getComputedStyle(document.documentElement).getPropertyValue(name).trim())
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
    return () => observer.disconnect()
  }, [name])
  return value
}

export function Swatch({ token, utility, role }: { token: string; utility: string; role: string }) {
  const value = useCssVar(token)
  return (
    <div className="flex items-center gap-3">
      <div className="size-12 shrink-0 rounded-lg border border-border" style={{ background: `var(${token})` }} />
      <div className="flex min-w-0 flex-col">
        <span className="text-caption font-medium">{role}</span>
        <span className="font-mono text-small text-muted-foreground">
          {token} · {utility}
        </span>
        <span className="font-mono text-small text-text-tertiary uppercase">{value}</span>
      </div>
    </div>
  )
}
