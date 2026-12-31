import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Insights } from "@/lib/coach/store"

const triggerClass = "text-foreground/70 hover:not-data-active:bg-surface-3/50 data-active:bg-surface-3"

type AiCoachProps = {
    // From loadInsights(). Either half can be missing: the recap until a
    // workout is saved, the suggestions until the first weekly run.
    insights: Insights | null
    // The surface — the host decides whether this is a full-bleed band or a card.
    className?: string
}

export default function AiCoach({ insights, className }: AiCoachProps) {
    return (
        <Tabs defaultValue="recap" className={cn(className)}>
            <div className="flex justify-between items-center">
                <div className="flex gap-2">
                    <Sparkles className="text-ai-purple" size={16}></Sparkles>
                     <h2 className="text-ai-purple">AI Coach</h2>
                </div>
                <TabsList className="bg-surface-2">
                    <TabsTrigger className={triggerClass} value="recap">
                        Recap
                    </TabsTrigger>
                    <TabsTrigger className={triggerClass} value="suggestions">
                        Suggestions
                    </TabsTrigger>
                </TabsList>
            </div>
            <TabsContent value="recap" className="flex min-h-0 flex-col">
                <Note text={insights?.recap} empty="Finish a workout and your coach's recap will show up here." />
            </TabsContent>
            <TabsContent value="suggestions" className="flex min-h-0 flex-col">
                <Note text={insights?.suggestions} empty="Your coach is writing this week's suggestions. Check back in a moment." />
            </TabsContent>
        </Tabs>
    )
}

// The coach writes a lead line followed by "- Label: text" bullets (see STYLE
// in lib/coach/insights.ts). Anything that isn't a bullet renders as a
// paragraph, so a note in any other shape still reads fine.
//
// Two things keep the card inside its dashboard column without a scrollbar.
// The coach is asked for one row of lead and two rows per bullet, and the
// clamps hold that if it overshoots. And when the column is too short even for
// that, the wrapping flex column pushes whole lines that don't fit into a
// second column, which the overflow clips — so a line is shown in full or not
// at all, never cut through. Where nothing limits the height (mobile Home),
// nothing wraps, and the clamps lift below md so the whole note shows.
function Note({ text, empty }: { text: string | null | undefined; empty: string }) {
    if (!text) return <p className="text-caption text-muted-foreground">{empty}</p>

    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean)

    return (
        <div className="flex min-h-0 flex-1 flex-col flex-wrap gap-x-4 gap-y-2 overflow-hidden text-caption">
            {lines.map((line) => {
                if (!line.startsWith("- ")) {
                    return <p key={line} className="line-clamp-1 w-full pb-1 max-md:line-clamp-none">{line}</p>
                }

                const bullet = line.slice(2)
                const colon = bullet.indexOf(": ")
                return (
                    <div key={line} className="flex w-full gap-2">
                        <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-ai-purple" />
                        <span className="line-clamp-2 text-muted-foreground max-md:line-clamp-none">
                            {colon < 0 ? bullet : (
                                <>
                                    <span className="font-medium text-foreground">{bullet.slice(0, colon)}</span>
                                    {bullet.slice(colon)}
                                </>
                            )}
                        </span>
                    </div>
                )
            })}
        </div>
    )
}
