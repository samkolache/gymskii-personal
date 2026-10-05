import { headers } from "next/headers"

// Server-only. Whether the request comes from a phone, read from the browser's
// own description of itself — the server never sees the screen width. Tablets
// and desktops are both "not a phone": an iPad says Mobile in its user agent,
// or passes itself off as a Mac, and either way lands on the desktop side.
export async function isPhone(): Promise<boolean> {
  const requestHeaders = await headers()
  const userAgent = requestHeaders.get("user-agent") ?? ""

  if (/iPad|Tablet/i.test(userAgent)) return false
  if (requestHeaders.get("sec-ch-ua-mobile") === "?1") return true
  return /Mobi|iPhone|iPod/i.test(userAgent)
}
