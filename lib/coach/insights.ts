import type Anthropic from "@anthropic-ai/sdk"
import { after } from "next/server"
import { asUser, dataUserId, OWNER_USER_ID } from "@/lib/auth"
import { startOfWeek } from "@/lib/home"
import { getSession, type WorkoutSession } from "@/lib/workout-history"
import { sessionDetail } from "@/lib/coach/snapshot"
import { anthropic, buildSystem, COACH_MODEL } from "@/lib/coach/client"
import {
  getInsights,
  getLatestSessionId,
  saveRecap,
  saveSuggestions,
  setRecapSession,
  setSuggestionsGeneratedAt,
  takeCoachTurn,
  type Insights,
} from "@/lib/coach/store"

// Server-only. Writes the two notes on the AI Coach card. Both are generated
// in the background and stored, so rendering the card never waits on — or pays
// for — a model call:
//
//   recap        once per workout
//   suggestions  once a week
//
// loadInsights() at the bottom decides when each is due.

// The system prompt (snapshot + memory) is always built by the caller, inside
// the request: its readers call connection(), which Next doesn't allow in an
// after() callback. Only the model call and the write run after the response,
// pinned to the user with asUser since the cookies are gone by then.
type System = Anthropic.TextBlockParam[]

// The card (app/components/shared/AiCoach.tsx) renders exactly this shape: a
// lead line, then "- Label: text" bullets.
//
// The lengths are sized to the desktop dashboard, where the card sits under
// Recent Workout in a column that shouldn't scroll. Recent Workout is 451px at
// its tallest, which on a 1512×860 window leaves the note about 170px: one row
// of lead and three two-row bullets. At 14px in a ~415px card a row holds about
// 58 characters, so that's 9 words of lead and 16 words per bullet. The card
// clamps to the same rows as a backstop.
const STYLE = `Format, exactly:
- First line: one sentence of at most 9 words that sums it up.
- Then exactly 3 bullet lines, one per body part (use "Cardio" if cardio is the point). Each starts with "- ", then the body part as the label, a colon, and one sentence. Each bullet is at most 16 words in total, label included.

The limits are hard — the note is shown in a small card, so pick the three things that matter most and leave the rest out. Address me as "you". Write dates the way you'd say them ("Sep 23"), not as 2026-09-23. No greeting, no preamble, and no markdown other than those "- " bullets.`

async function write(system: System, prompt: string): Promise<string> {
  const response = await anthropic().messages.create({
    model: COACH_MODEL,
    max_tokens: 16000,
    output_config: { effort: "low" },
    system,
    messages: [{ role: "user", content: prompt }],
  })

  const text = response.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("")
    .trim()

  if (!text) throw new Error(`The coach wrote nothing (stop reason: ${response.stop_reason}).`)
  return text
}

// The session is spelled out in the prompt rather than referred to by id, so
// the recap never depends on the model finding it in the snapshot.
async function generateRecap(session: WorkoutSession, system: System) {
  const recap = await write(
    system,
    `Here is my most recent workout, every set of it:

${sessionDetail(session)}

Write the recap of this workout for my home screen: what stood out — PRs, lifts that moved up or slipped compared with before, anything in my notes. Use the real numbers.

${STYLE}`,
  )
  await saveRecap(session.id, recap)
}

async function generateSuggestions(system: System) {
  const suggestions = await write(
    system,
    `It's a new week. Write this week's suggestions for my home screen, based on how the last week or two of training went against my goals. Be specific about what to change: a rep or weight target on a named lift ("add a rep to X at Y lb"), a lift that has stalled, or a muscle group or favorite exercise I've been skipping. If I haven't trained recently, say what to start with.

${STYLE}`,
  )
  await saveSuggestions(suggestions)
}

// A note is a model call like any chat message, so it comes out of the same
// daily allowance — otherwise saving workouts over and over would be a way
// round the cap. Out of turns, the note waits for a later load.
async function hasTurn(userId: string) {
  return userId === OWNER_USER_ID || (await takeCoachTurn()) === "ok"
}

// What the AI Coach card renders — and where both notes are triggered. Each is
// written once the response is out, so this load still shows the old note and
// the next one has the new:
//
//   recap        when the newest session isn't the one the stored recap is
//                about. Checking here rather than on save means a workout
//                added any other way, or a run that failed, still gets one.
//   suggestions  when the stored ones predate this Monday.
//
// Never throws — the coach is optional, and the pages that show the card must
// render without its tables or its API key.
export async function loadInsights(): Promise<Insights | null> {
  let insights: Insights | null
  let latestSessionId: string | null
  let userId: string
  try {
    userId = await dataUserId()
    ;[insights, latestSessionId] = await Promise.all([getInsights(), getLatestSessionId()])
  } catch {
    return null
  }

  const previousSession = insights?.sessionId ?? null
  const recapDue = latestSessionId !== null && latestSessionId !== previousSession

  const previousRun = insights?.suggestionsGeneratedAt ?? null
  const suggestionsDue = !previousRun || new Date(previousRun) < startOfWeek()

  if (!recapDue && !suggestionsDue) return insights

  let system: System
  let latestSession: WorkoutSession | null = null
  try {
    ;[system, latestSession] = await Promise.all([
      buildSystem(),
      recapDue ? getSession(latestSessionId!) : null,
    ])
  } catch (error) {
    console.error("Coach notes failed:", error)
    return insights
  }

  // Each claims its slot before calling the model, so two loads in the same
  // moment don't both pay for it, and gives the slot back if the call fails.
  if (latestSession) {
    const session = latestSession
    after(() =>
      asUser(userId, async () => {
        try {
          if (!(await hasTurn(userId))) return
          await setRecapSession(session.id)
          try {
            await generateRecap(session, system)
          } catch (error) {
            await setRecapSession(previousSession)
            throw error
          }
        } catch (error) {
          console.error("Coach recap failed:", error)
        }
      }),
    )
  }

  if (suggestionsDue) {
    after(() =>
      asUser(userId, async () => {
        try {
          if (!(await hasTurn(userId))) return
          await setSuggestionsGeneratedAt(new Date().toISOString())
          try {
            await generateSuggestions(system)
          } catch (error) {
            await setSuggestionsGeneratedAt(previousRun)
            throw error
          }
        } catch (error) {
          console.error("Weekly coach suggestions failed:", error)
        }
      }),
    )
  }

  return insights
}
