import { randomUUID } from "node:crypto";
import { after } from "next/server";

import { personaTypeFromCookies, simulation } from "@/lib/analytics/events";
import { trackServer } from "@/lib/analytics/server";
import { db } from "@/lib/db";

const ID = /^[a-z0-9]{6,40}$/;
const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless|lighthouse|curl|wget|python|node-fetch|axios/i;

/**
 * Called by the view counter on published pages (no account; the only cookie read is
 * the swarm cookie, which marks an AI user's views). Sends
 * `site_viewed` to PostHog from here, without creating a person for the visitor.
 * Always answers 204, so the page never shows an error.
 */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  if (BOTS.test(request.headers.get("user-agent") ?? "")) return done;

  let body: { site?: unknown; referrer?: unknown; utm_source?: unknown };
  try {
    body = JSON.parse((await request.text()).slice(0, 2000));
  } catch {
    return done;
  }
  const siteId = typeof body.site === "string" && ID.test(body.site) ? body.site : null;
  if (!siteId) return done;

  // Only live sites count.
  const site = await db.site.findFirst({ where: { id: siteId, slug: { not: null } }, select: { id: true } });
  if (!site) return done;

  const properties = {
    site_id: siteId,
    referrer: referrerHost(body.referrer, request),
    utm_source: utmSource(body.utm_source),
  };
  // An AI user's browser carries the swarm cookie (set by the published page itself).
  const marking = simulation(null, personaTypeFromCookies(request.headers.get("cookie")));
  after(() => trackServer("site_viewed", properties, { distinctId: randomUUID(), simulation: marking, personless: true }));
  return done;
}

/** Where the visitor came from, as a host like "linkedin.com"; null for direct visits and our own pages. */
function referrerHost(value: unknown, request: Request): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const host = new URL(value).hostname.replace(/^www\./, "").toLowerCase();
    return host && host !== new URL(request.url).hostname ? host.slice(0, 100) : null;
  } catch {
    return null;
  }
}

function utmSource(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const source = value.trim().toLowerCase().slice(0, 60);
  return source || null;
}
