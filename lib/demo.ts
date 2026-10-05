// The recruiter view: a signed-out visitor who chose "See my live dashboard".
// They read the owner's data and can't write. Everything that view shows
// differently from the owner's own is set in this file.
//
// No server-only imports here — proxy.ts reads the cookie name.

export const DEMO_COOKIE = "gymskii_demo"

// The one coach conversation the demo shows, read-only. A chat is titled after
// its first question, so this is that question; matching ignores case. With
// several chats of the same title the most recently active wins, and with none
// the demo shows an empty coach.
export const DEMO_CHAT_TITLE = "what time did i sleep last night"

// A night whose real bedtime falls in this window is swapped for DEMO_SLEEP in
// the demo, so a late night isn't on show. Minutes past midnight.
export const DEMO_LATE_BEDTIME_FROM = 2 * 60
export const DEMO_LATE_BEDTIME_UNTIL = 12 * 60

const BEDTIME_MINUTES = 23 * 60 + 30
const WAKE_MINUTES = 7 * 60 + 30
const MINUTES_TO_FALL_ASLEEP = 10

export const DEMO_SLEEP = {
  bedtime: "11:30 PM",
  wakeTime: "7:30 AM",
  bedtimeMinutes: BEDTIME_MINUTES,
  wakeMinutes: WAKE_MINUTES,
  minutesToFallAsleep: MINUTES_TO_FALL_ASLEEP,
  // In bed 8 hours, less the time it took to fall asleep.
  minutesAsleep: WAKE_MINUTES + 24 * 60 - BEDTIME_MINUTES - MINUTES_TO_FALL_ASLEEP,
}
