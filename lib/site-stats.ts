import "server-only";

import { cacheLife } from "next/cache";

/**
 * Views of published sites, from PostHog's query API with our personal API key
 * (server only): the last `days` days, or all of them when `days` is null (Pro).
 * Cached for a few minutes.
 */

export type SiteStats = { views: number; sources: { name: string; views: number }[] };
/** Per site id; null when the stats aren't set up or PostHog didn't answer. */
export type ViewStats = Record<string, SiteStats> | null;

const ID = /^[a-z0-9]{6,40}$/;

/** PostHog's app host for the API (`us.posthog.com`), from the ingest host (`us.i.posthog.com`). */
function apiHost(): string | null {
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
  return host ? host.replace("://us.i.posthog.com", "://us.posthog.com").replace("://eu.i.posthog.com", "://eu.posthog.com") : null;
}

export async function getViewStats(siteIds: string[], environment: "dev" | "prod", days: number | null): Promise<ViewStats> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 120, expire: 3600 });

  const project = process.env.POSTHOG_PROJECT_ID?.trim();
  const key = process.env.POSTHOG_PERSONAL_API_KEY?.trim();
  const host = apiHost();
  const ids = siteIds.filter((id) => ID.test(id));
  if (!project || !key || !host || !/^\d+$/.test(project)) return null;
  if (days !== null && !(Number.isInteger(days) && days > 0)) return null;
  if (!ids.length) return {};

  // Ids, days and the environment are checked above, so they're safe to put in the query.
  const query = `
    SELECT properties.site_id AS site,
           coalesce(nullIf(properties.utm_source, ''), nullIf(properties.referrer, ''), 'direct') AS source,
           count() AS views
    FROM events
    WHERE event = 'site_viewed'
      ${days === null ? "" : `AND timestamp > now() - INTERVAL ${days} DAY`}
      AND properties.environment = '${environment}'
      AND properties.site_id IN (${ids.map((id) => `'${id}'`).join(", ")})
    GROUP BY site, source
    ORDER BY views DESC
    LIMIT 1000`;

  try {
    const response = await fetch(`${host}/api/projects/${project}/query/`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      // We cache the numbers ourselves (above), so ask PostHog for fresh ones. Its own
      // cache would otherwise keep an empty answer from before the views were processed.
      body: JSON.stringify({ query: { kind: "HogQLQuery", query }, name: "folio dashboard site views", refresh: "force_blocking" }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error(`[site-stats] PostHog query failed: ${response.status}`);
      return null;
    }
    const { results } = (await response.json()) as { results: [string, string, number][] };
    const stats: Record<string, SiteStats> = {};
    for (const [site, source, views] of results) {
      const entry = (stats[site] ??= { views: 0, sources: [] });
      entry.views += Number(views);
      // "linkedin" from utm_source and "linkedin.com" from the referrer are one source.
      const name = sourceName(source);
      const same = entry.sources.find((s) => s.name === name);
      if (same) same.views += Number(views);
      else entry.sources.push({ name, views: Number(views) });
    }
    for (const entry of Object.values(stats)) {
      entry.sources = entry.sources.sort((a, b) => b.views - a.views).slice(0, 3);
    }
    return stats;
  } catch (error) {
    console.error("[site-stats] PostHog query failed", error instanceof Error ? error.message : error);
    return null;
  }
}

const NAMES: Record<string, string> = {
  direct: "Direct",
  linkedin: "LinkedIn",
  "linkedin.com": "LinkedIn",
  "lnkd.in": "LinkedIn",
  github: "GitHub",
  "github.com": "GitHub",
  x: "X",
  "x.com": "X",
  twitter: "X",
  "t.co": "X",
  instagram: "Instagram",
  "instagram.com": "Instagram",
  google: "Google",
  "google.com": "Google",
  resume: "Resume",
};

function sourceName(source: string): string {
  return NAMES[source] ?? source;
}
