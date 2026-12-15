import { appendFileSync } from "node:fs";

import { z } from "zod";

import { runSession, type SessionLog } from "./agent.ts";
import type { Budget, Spend } from "./budget.ts";
import { BASE_URL, EMAIL_PREFIX } from "./config.ts";
import { newHumanContext } from "./browser.ts";
import { askModel } from "./model.ts";
import { createPersona, type Persona, PERSONA_TYPES } from "./persona.ts";
import { aiEditsUsed, appSawPro, findUserByEmail, sitesOf } from "./services.ts";

/** Where people come from on their first visit. Picked at random: it's the world, not the person's choice. */
const ENTRY_SOURCES: { label: string; referer?: string; utm?: string }[] = [
  { label: "direct" },
  { label: "google", referer: "https://www.google.com/" },
  { label: "linkedin", referer: "https://www.linkedin.com/" },
  { label: "reddit", referer: "https://www.reddit.com/" },
  { label: "newsletter", utm: "newsletter" },
];

/** Where visitors to a published site come from. */
const VISITOR_SOURCES: { label: string; referer?: string; utm?: string }[] = [
  { label: "linkedin", referer: "https://www.linkedin.com/" },
  { label: "github", referer: "https://github.com/" },
  { label: "x", referer: "https://t.co/" },
  { label: "email", utm: "email" },
  { label: "direct" },
];

export type UserReport = {
  key: string;
  email: string;
  clerkUserId: string | null;
  persona: Persona;
  entry: string;
  sessions: { end: SessionLog["end"]; actions: number; urls: string[] }[];
  /** Checked against the site, Clerk and the database, not taken from the AI user's word. */
  verified: {
    signedUp: boolean;
    sites: number;
    aiEditsUsed: number;
    published: { siteId: string; slug: string; url: string; opens: boolean }[];
    pro: boolean;
  };
  /** Where what the AI user believed differs from what was checked. */
  mismatches: string[];
  visitors: { source: string; url: string; counted: boolean }[];
  summary: string;
  spend: Spend;
  error?: string;
};

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs one AI user: a persona, their sessions, the checks, and their report. */
export async function runUser(params: {
  runId: string;
  index: number;
  budget: Budget;
  personas: Persona[];
  logFile: string;
}): Promise<UserReport> {
  const { runId, index, budget, logFile } = params;
  const key = `u${index}`;
  const email = `${EMAIL_PREFIX}${runId}_${index}@example.com`;
  const log = (line: string) => {
    appendFileSync(logFile, `${line}\n`);
    console.log(`[${key}] ${line}`);
  };

  const type = PERSONA_TYPES[(index - 1) % PERSONA_TYPES.length];
  const persona = await createPersona(budget, key, type, params.personas);
  log(`persona: ${persona.name}, ${type}, patience ${persona.patience}, paying ${persona.paying}`);

  const report: UserReport = {
    key,
    email,
    clerkUserId: null,
    persona,
    entry: "",
    sessions: [],
    verified: { signedUp: false, sites: 0, aiEditsUsed: 0, published: [], pro: false },
    mismatches: [],
    visitors: [],
    summary: "",
    spend: budget.forUser(key),
  };

  try {
    // First visit, from a random source, marked as an AI user with ?swarm=.
    const entry = pick(ENTRY_SOURCES);
    report.entry = entry.label;
    const first = await visit({ entry, earlier: null });
    report.sessions.push(first);

    // Second visit, only if they said they'd come back (and signed up, so there's something to come back to).
    await check();
    if (first.end.willComeBack && report.verified.signedUp && budget.canStartUser()) {
      const pause = 60_000 + Math.random() * 60_000;
      log(`coming back in ${Math.round(pause / 1000)} s`);
      await sleep(pause);
      const earlier = `${first.end.reason} (${first.actions} actions last time.)`;
      report.sessions.push(await visit({ entry: { label: "direct" }, earlier }));
      await check();
    }

    // People they shared a live site with drop by.
    for (const site of report.verified.published.filter((p) => p.opens)) {
      const count = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) report.visitors.push(await visitPublished(site.url, pick(VISITOR_SOURCES)));
    }
  } catch (error) {
    report.error = String(error).split("\n")[0].slice(0, 300);
    log(`error: ${report.error}`);
    await check().catch(() => {});
  }

  report.mismatches = mismatches(report);
  report.summary = await summarize(report, budget).catch(() => "(no summary)");
  report.spend = budget.forUser(key);
  log(`summary: ${report.summary}`);
  return report;

  async function visit({ entry, earlier }: { entry: { label: string; referer?: string; utm?: string }; earlier: string | null }) {
    const context = await newHumanContext();
    try {
      const url = new URL(BASE_URL);
      url.searchParams.set("swarm", persona.persona_type);
      if (entry.utm) url.searchParams.set("utm_source", entry.utm);
      const session = await runSession({ context, persona, email, startUrl: url.toString(), referer: entry.referer, earlier, budget, userKey: key, log });
      return { end: session.end, actions: session.steps.length, urls: session.urls };
    } finally {
      // Let the last events and replay snapshots leave the browser before it closes.
      await sleep(4000);
      await context.close().catch(() => {});
    }
  }

  async function check() {
    const user = await findUserByEmail(email);
    report.clerkUserId = user?.id ?? null;
    report.verified.signedUp = !!user;
    if (!user) return;
    const sites = await sitesOf(user.id);
    report.verified.sites = sites.length;
    report.verified.aiEditsUsed = await aiEditsUsed(user.id);
    report.verified.pro = await appSawPro(user.id);
    report.verified.published = [];
    for (const site of sites.filter((s) => s.slug)) {
      const url = `${BASE_URL}/s/${site.slug}`;
      // A plain request, so checking doesn't count as a view: the view counter only runs in a browser.
      const response = await fetch(url).catch(() => null);
      const html = response?.ok ? await response.text() : "";
      report.verified.published.push({ siteId: site.id, slug: site.slug!, url, opens: !!response?.ok && html.includes('name="folio-site"') });
    }
  }

  async function visitPublished(siteUrl: string, source: { label: string; referer?: string; utm?: string }) {
    const context = await newHumanContext();
    try {
      const url = new URL(siteUrl);
      url.searchParams.set("swarm", "visitor");
      if (source.utm) url.searchParams.set("utm_source", source.utm);
      const page = await context.newPage();
      const counted = page.waitForRequest((r) => r.url().endsWith("/api/views"), { timeout: 15_000 }).then(() => true, () => false);
      await page.goto(url.toString(), { waitUntil: "load", referer: source.referer });
      await page.mouse.wheel(0, 900);
      await sleep(2000 + Math.random() * 4000);
      const result = { source: source.label, url: url.toString(), counted: await counted };
      log(`visitor from ${source.label}: ${result.counted ? "view sent" : "no view sent"}`);
      return result;
    } finally {
      await context.close().catch(() => {});
    }
  }
}

function mismatches(report: UserReport): string[] {
  const found: string[] = [];
  const last = report.sessions.at(-1)?.end;
  const live = report.verified.published.some((p) => p.opens);
  if (report.sessions.some((s) => s.end.believesPublished) && !live) found.push("believed the site was published, but no published link opens");
  if (last && !last.believesPublished && live) found.push("didn't think the site was live, but a published link opens");
  if (report.sessions.some((s) => s.end.believesPaid) && !report.verified.pro) found.push("believed they paid, but the app never saw them on Pro");
  return found;
}

const summarySchema = z.object({ summary: z.string() });

/** The AI user's own short account of the visit, written from its steps and checked facts. */
async function summarize(report: UserReport, budget: Budget): Promise<string> {
  const facts = JSON.stringify({ verified: report.verified, mismatches: report.mismatches, entry: report.entry });
  const sessions = report.sessions.map((s, i) => `Visit ${i + 1}: ${s.actions} actions, ended by ${s.end.by}: ${s.end.reason}`).join("\n");
  const { summary } = await askModel({
    budget,
    userKey: report.key,
    instructions:
      "Write 2 or 3 plain sentences in the first person, as this person: what you tried on Folio and why you stopped. Stick to the checked facts; where your belief differs from them, say what the check found.",
    text: `Person: ${report.persona.name} (${report.persona.persona_type}). ${report.persona.goal}\n${sessions}\nChecked facts: ${facts}`,
    schema: summarySchema,
    name: "report",
  });
  return summary;
}
