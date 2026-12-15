import { connection } from "next/server";

import { parsePersonaType, SWARM_PARAM, swarmCookieHeader } from "@/lib/analytics/events";
import { isProUser } from "@/lib/billing";
import { getPublishedPage } from "@/lib/publishing";
import { withBadge } from "@/lib/site/badge";
import { notFoundPage } from "@/lib/site/not-found-page";

/**
 * A published page. Plain HTML from the published version, rendered at publish
 * time: no Next.js runtime, no PostHog, no Clerk in the page (the proxy skips /s/).
 * Free users' pages get the "Made with Folio" badge, checked against Clerk on
 * our server (cached for about a minute).
 */
export async function GET(request: Request, { params }: RouteContext<"/s/[slug]">) {
  await connection();
  const { slug } = await params;
  const page = await getPublishedPage(slug.toLowerCase());
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    // Always ask again, so a new publish or an unpublish shows straight away.
    "cache-control": "public, max-age=0, must-revalidate",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
  });
  // The proxy skips /s/, so `?swarm=` is remembered here. The view counter's request
  // then carries the cookie, and /api/views marks the view as simulated.
  const url = new URL(request.url);
  const personaType = parsePersonaType(url.searchParams.get(SWARM_PARAM));
  if (personaType) {
    headers.set("cache-control", "private, no-store");
    headers.append("set-cookie", swarmCookieHeader(personaType, url.protocol === "https:"));
  }
  if (!page) return new Response(notFoundPage(slug), { status: 404, headers });
  const pro = await isProUser(page.userId);
  return new Response(pro ? page.html : withBadge(page.html), { headers });
}
