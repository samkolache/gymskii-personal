import { cn } from "@/lib/utils"
import type { MemoryCardProps } from "@/lib/coach/components"
import { CARD, EYEBROW } from "./styles"

// What the coach has saved about them between chats.
export function MemoryCard({ notes }: MemoryCardProps) {
  return (
    <section className={cn(CARD, "flex flex-col gap-3 p-4")}>
      <header className="flex flex-col gap-1">
        <p className={cn(EYEBROW, "text-ai-purple")}>Coach memory</p>
        <h4>What I remember</h4>
      </header>

      <ul className="flex flex-col gap-2 text-caption">
        {notes.map((note, i) => (
          <li key={i} className="flex gap-2">
            <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-ai-purple" />
            {note}
          </li>
        ))}
      </ul>
    </section>
  )
}
