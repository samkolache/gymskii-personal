"use client"

import { useLayoutEffect } from "react"
import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"

// Same key the inline script in app/layout.tsx reads before first paint.
const STORAGE_KEY = "theme"

function applyTheme(theme: string) {
  document.documentElement.setAttribute("data-theme", theme)
}

// In development, Strict Mode's remount resets <html> to the attributes in
// JSX, dropping the one the inline script set. Re-apply it before paint.
export function ThemeSync() {
  useLayoutEffect(() => {
    try {
      const theme = localStorage.getItem(STORAGE_KEY)
      if (theme) applyTheme(theme)
    } catch {}
  }, [])

  return null
}

export function ThemeToggle({ className }: { className?: string }) {
  function toggle() {
    const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light"
    applyTheme(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {}
  }

  // Both icons render and CSS picks one, so the markup doesn't depend on the
  // stored theme and can't mismatch on hydration.
  return (
    <Button size="icon" aria-label="Toggle theme" onClick={toggle} className={className}>
      <Moon className="size-4 light:hidden" />
      <Sun className="hidden size-4 light:block" />
    </Button>
  )
}
