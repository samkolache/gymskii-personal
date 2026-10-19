import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { DEMO_COOKIE } from "@/lib/demo"

// Runs before every page and API route. Two jobs: refresh the Supabase session
// cookie (Server Components can't write cookies, so it has to happen here),
// and send anyone who is neither signed in nor in the demo to /login.

// Reachable signed out: the sign-in page, the OAuth return, and the privacy
// policy Google's OAuth review links to.
const PUBLIC_PATHS = ["/login", "/auth", "/privacy-policy"]

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(toSet) {
          // A refreshed session goes onto the request, for the render that
          // follows, and onto the response, for the browser.
          for (const { name, value } of toSet) request.cookies.set(name, value)
          response = NextResponse.next({ request })
          for (const { name, value, options } of toSet) {
            response.cookies.set(name, value, options)
          }
        },
      },
    },
  )

  // Nothing between creating the client and this call — it's what refreshes
  // an expired session.
  const { data } = await supabase.auth.getClaims()
  const signedIn = Boolean(data?.claims)

  const { pathname } = request.nextUrl
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))

  if (signedIn) {
    if (pathname === "/login") return redirectTo(request, response, "/")
    return response
  }

  if (isPublic || request.cookies.get(DEMO_COOKIE)?.value === "1") return response

  if (pathname.startsWith("/api/")) {
    return Response.json({ error: "Sign in to do that." }, { status: 401 })
  }
  return redirectTo(request, response, "/login")
}

// Carries over any cookies the session refresh set, so they aren't lost with
// the response they were written to.
function redirectTo(request: NextRequest, from: NextResponse, pathname: string) {
  const url = request.nextUrl.clone()
  url.pathname = pathname
  url.search = ""

  const redirect = NextResponse.redirect(url)
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie)
  return redirect
}

export const config = {
  matcher: [
    // Everything except Next's own assets and static files.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
}
