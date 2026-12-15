import { posthogQuery } from "./services.ts";
import type { UserReport } from "./user.ts";

/** Events posthog-node sends by itself, which can't carry one browser's persona (see build notes). */
const SDK_EVENTS = new Set(["$feature_flag_called", "$experiment_exposure"]);

export type PilotCheck = {
  lines: { ok: boolean | null; text: string }[];
  /** Per user, in dollars: the runner's model calls (exact) and the app's AI calls (from PostHog). */
  costs: { key: string; runnerUsd: number; appUsd: number; totalUsd: number }[];
  costPerUserUsd: number;
  estimateFor50Usd: number;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const quote = (values: string[]) => values.map((v) => `'${v.replace(/[^A-Za-z0-9_-]/g, "")}'`).join(", ");

/**
 * Checks that the pilot's AI users reached PostHog through the app, marked as
 * simulated with their persona type, and works out what each one cost.
 */
export async function checkPilot(reports: UserReport[], since: Date): Promise<PilotCheck> {
  const lines: PilotCheck["lines"] = [];
  const ok = (value: boolean | null, text: string) => {
    lines.push({ ok: value, text });
    console.log(`${value === null ? "INFO" : value ? "PASS" : "FAIL"}  ${text}`);
  };
  const ids = reports.map((r) => r.clerkUserId).filter((id): id is string => !!id);
  const from = `toDateTime('${since.toISOString().slice(0, 19).replace("T", " ")}')`;
  const persons = `e.person_id IN (SELECT person_id FROM person_distinct_ids WHERE distinct_id IN (${quote(ids)}))`;

  const siteIds = reports.flatMap((r) => r.verified.published.map((p) => p.siteId));
  const visitors = reports.flatMap((r) => r.visitors);
  const sent = visitors.filter((v) => v.counted).length;
  const visitorViews = async () =>
    siteIds.length
      ? (await posthogQuery<[number]>(`SELECT count() FROM events WHERE event = 'site_viewed' AND timestamp > ${from} AND properties.site_id IN (${quote(siteIds)}) AND properties.persona_type = 'visitor'`))[0][0]
      : 0;

  // PostHog takes a few minutes to ingest. Wait until every sign-up and every visitor view is in (10 minutes at most);
  // the last visitors leave just before this check starts.
  for (let waited = 0; ; waited += 45) {
    const [[signups]] = ids.length
      ? await posthogQuery<[number]>(`SELECT count(DISTINCT distinct_id) FROM events WHERE event = 'signed_up' AND distinct_id IN (${quote(ids)}) AND timestamp > ${from}`)
      : [[0]];
    const views = await visitorViews();
    if ((signups >= ids.length && views >= sent) || waited >= 600) break;
    console.log(`waiting for PostHog: ${signups} of ${ids.length} sign-ups and ${views} of ${sent} visitor views in after ${waited} s`);
    await sleep(45_000);
  }

  ok(ids.length > 0, `${ids.length} of ${reports.length} AI users signed up`);
  if (ids.length) {
    const rows = await posthogQuery<[string, string, number, number, number]>(
      `SELECT pdi.distinct_id, e.event, count(), countIf(e.properties.simulated = true), countIf(e.properties.persona_type IS NOT NULL)
       FROM events e JOIN person_distinct_ids pdi ON e.person_id = pdi.person_id
       WHERE pdi.distinct_id IN (${quote(ids)}) AND e.timestamp > ${from}
       GROUP BY pdi.distinct_id, e.event LIMIT 10000`,
    );
    const total = rows.reduce((sum, r) => sum + r[2], 0);
    const unmarked = rows.filter((r) => !SDK_EVENTS.has(r[1]) && (r[3] < r[2] || r[4] < r[2]));
    ok(total > 0, `${total} events reached PostHog from the AI users' people`);
    ok(unmarked.length === 0, unmarked.length ? `unmarked events: ${unmarked.map((r) => `${r[1]} (${r[2] - Math.min(r[3], r[4])})`).join(", ")}` : "every event is simulated: true with a persona_type (except posthog-node's own flag events)");
    const reached = new Set(rows.map((r) => r[0]));
    ok(ids.every((id) => reached.has(id)), `events from ${reached.size} of ${ids.length} signed-up users`);
    const byEvent = new Map<string, number>();
    for (const r of rows) byEvent.set(r[1], (byEvent.get(r[1]) ?? 0) + r[2]);
    ok(null, `events: ${[...byEvent].sort((a, b) => b[1] - a[1]).map(([e, n]) => `${e} ${n}`).join(", ")}`);

    const variants = await posthogQuery<[string | null, number]>(
      `SELECT properties.first_draft_model, count() FROM events
       WHERE event = 'site_generated' AND distinct_id IN (${quote(ids)}) AND timestamp > ${from} GROUP BY properties.first_draft_model`,
    );
    ok(null, `experiment variants on first drafts: ${variants.map(([v, n]) => `${v ?? "template (not in the experiment)"} ${n}`).join(", ") || "no first drafts"}`);

    const surveys = await posthogQuery<[string, number]>(
      `SELECT e.event, count() FROM events e WHERE ${persons} AND e.timestamp > ${from} AND e.event IN ('survey shown', 'survey sent', 'survey dismissed') GROUP BY e.event`,
    );
    ok(null, `survey: ${surveys.map(([e, n]) => `${e} ${n}`).join(", ") || "never shown"}`);

    const [[replays]] = await posthogQuery<[number]>(
      `SELECT count(DISTINCT session_id) FROM session_replay_events WHERE session_id IN (
         SELECT DISTINCT toString(e.properties.$session_id) FROM events e WHERE ${persons} AND e.timestamp > ${from})`,
    );
    ok(replays > 0, `${replays} session replays recorded for the AI users`);
  }

  if (siteIds.length) {
    // Views of the AI users' sites: by visitors (persona_type visitor) and by the owners checking their own link
    // (their own persona type). All must be simulated.
    const [[views, simulated]] = await posthogQuery<[number, number]>(
      `SELECT count(), countIf(properties.simulated = true AND properties.persona_type IS NOT NULL) FROM events
       WHERE event = 'site_viewed' AND timestamp > ${from} AND properties.site_id IN (${quote(siteIds)})`,
    );
    const fromVisitors = await visitorViews();
    ok(fromVisitors === sent, `visitors: ${sent} views sent from LinkedIn, GitHub, X, email and direct; ${fromVisitors} arrived as persona_type visitor`);
    ok(simulated === views, `all ${views} site_viewed on the AI users' sites are simulated with a persona type (${views - fromVisitors} by the owners themselves)`);
  }

  // Cost per user: the runner's calls are exact; the app's AI calls come from its own $ai_generation traces.
  const appCost = new Map<string, number>();
  if (ids.length) {
    const rows = await posthogQuery<[string, number]>(
      `SELECT distinct_id, sum(toFloat(properties.$ai_total_cost_usd)) FROM events
       WHERE event = '$ai_generation' AND distinct_id IN (${quote(ids)}) AND timestamp > ${from} GROUP BY distinct_id LIMIT 10000`,
    );
    for (const [id, usd] of rows) appCost.set(id, usd);
  }
  const costs = [...reports].sort((a, b) => Number(a.key.slice(1)) - Number(b.key.slice(1))).map((r) => {
    const appUsd = r.clerkUserId ? (appCost.get(r.clerkUserId) ?? 0) : 0;
    return { key: r.key, runnerUsd: r.spend.runnerUsd, appUsd, totalUsd: r.spend.runnerUsd + appUsd };
  });
  const costPerUserUsd = costs.reduce((sum, c) => sum + c.totalUsd, 0) / Math.max(costs.length, 1);
  return { lines, costs, costPerUserUsd, estimateFor50Usd: costPerUserUsd * 50 };
}
