"use client"

import { useEffect } from "react"
import { ErrorScreen } from "@/app/components/shared/ErrorScreen"

export default function Error({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return <ErrorScreen />
}
