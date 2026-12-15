import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { parsePersonaType, SWARM_COOKIE, SWARM_PARAM, swarmCookieHeader } from "@/lib/analytics/events";

// Clerk reads the session here. It doesn't decide who may see what: every page,
// route and Server Function checks for itself with `await auth.protect()`
// (enforced by the @clerk/next/require-auth-protection lint rule).
export default clerkMiddleware((_auth, request) => {
  // `?swarm=<persona type>` marks this browser as an AI user from now on (see events.ts).
  const personaType = parsePersonaType(request.nextUrl.searchParams.get(SWARM_PARAM));
  if (!personaType) return;
  // Also on this request, so a server event sent while rendering it is marked too.
  request.cookies.set(SWARM_COOKIE, personaType);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.headers.append("set-cookie", swarmCookieHeader(personaType, request.nextUrl.protocol === "https:"));
  return response;
});

// Skips Next.js internals, static files and the PostHog proxy at /ingest, and
// published pages at /s/ (they never load Clerk; their route sets the swarm cookie itself).
export const config = {
  matcher: [
    "/((?!_next|ingest|s/|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Every API route except /api/views, which published pages call.
    "/(api(?!/views)|trpc)(.*)",
  ],
};
