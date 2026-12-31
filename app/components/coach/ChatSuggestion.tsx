import { ArrowUpRight } from "lucide-react"

type ChatSuggestionProps = {
  text: string
  onSelect: (text: string) => void
  disabled?: boolean
}

export function ChatSuggestion({ text, onSelect, disabled = false }: ChatSuggestionProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(text)}
      className="group flex w-full items-center justify-between gap-3 border-b border-divider py-4 text-left text-caption transition-colors outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
    >
      <span className="min-w-0 wrap-anywhere">{text}</span>
      <ArrowUpRight
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
      />
    </button>
  )
}
