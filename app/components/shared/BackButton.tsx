"use client"

import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"

type BackButtonProps = {
  // Where to go when there's no history to pop, e.g. the page was opened directly.
  fallbackHref: string
  label?: string
}

export function BackButton({ fallbackHref, label = "Back" }: BackButtonProps) {
  const router = useRouter()

  return (
    <Button
      variant="outline"
      size="icon-lg"
      className="flex-none rounded-full"
      aria-label={label}
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallbackHref))}
    >
      <ArrowLeft aria-hidden="true" />
    </Button>
  )
}
