"use client"

import { useEffect, useState, type RefObject } from "react"

export function useKeyboardInset(chatRef: RefObject<HTMLElement | null>) {
  const [inset, setInset] = useState(0)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return

    function update() {
      const chat = chatRef.current
      if (!chat || !viewport) return

      const isTyping = document.activeElement instanceof HTMLInputElement
      const isZoomedIn = viewport.scale > 1
      const visibleBottom = viewport.offsetTop + viewport.height
      const hiddenHeight = chat.getBoundingClientRect().bottom - visibleBottom
      setInset(isTyping && !isZoomedIn ? Math.max(0, hiddenHeight) : 0)
    }

    viewport.addEventListener("resize", update)
    viewport.addEventListener("scroll", update)
    return () => {
      viewport.removeEventListener("resize", update)
      viewport.removeEventListener("scroll", update)
    }
  }, [chatRef])

  return inset
}
