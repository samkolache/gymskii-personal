import { CoachChat } from "@/app/components/shared/CoachChat"

// The same chat the navbar opens as a modal, as a full page for direct links.
export default function CoachPage() {
  return (
    // Fills the viewport above the fixed BottomNav, which only exists below md.
    <div className="flex h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] flex-col md:h-dvh">
      <CoachChat className="flex-1" title={<h1 className="text-heading-sm">AI Coach</h1>} />
    </div>
  )
}
