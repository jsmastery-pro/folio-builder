import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { clerkSetup } from "@clerk/testing/playwright";

import { closeBrowser } from "./browser.ts";
import { Budget } from "./budget.ts";
import { BASE_URL, DEFAULT_BUDGET_USD, DEFAULT_CONCURRENCY, MAX_USERS, requireEnv, ROOT } from "./config.ts";
import type { Persona } from "./persona.ts";
import { checkPilot, type PilotCheck } from "./pilot.ts";
import { closeDatabase } from "./services.ts";
import { runUser, type UserReport } from "./user.ts";

const HELP = `AI users on Folio, each a real browser driven by the fast OpenAI model.

  pnpm swarm --pilot                 5 users, then check PostHog and report the cost per user
  pnpm swarm --users 20              20 users (at most ${MAX_USERS}, SWARM_MAX_USERS)
  options: --budget <dollars> (default ${DEFAULT_BUDGET_USD}), --concurrency <n> (default ${DEFAULT_CONCURRENCY}), --check (PostHog check after any run)

Runs against ${BASE_URL} (SWARM_BASE_URL). Delete the users afterwards with: pnpm swarm:cleanup`;

const { values } = parseArgs({
  options: {
    users: { type: "string" },
    budget: { type: "string" },
    concurrency: { type: "string" },
    pilot: { type: "boolean", default: false },
    check: { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});
if (values.help) {
  console.log(HELP);
  process.exit(0);
}

const users = values.pilot ? 5 : Number(values.users ?? NaN);
if (!Number.isInteger(users) || users < 1) {
  console.log(HELP);
  process.exit(1);
}
if (users > MAX_USERS) {
  console.error(`${users} users is over the limit of ${MAX_USERS} (SWARM_MAX_USERS).`);
  process.exit(1);
}
const budget = new Budget(Number(values.budget ?? DEFAULT_BUDGET_USD));
const concurrency = Math.min(Number(values.concurrency ?? DEFAULT_CONCURRENCY) || DEFAULT_CONCURRENCY, users);

requireEnv("OPENAI_API_KEY", "CLERK_SECRET_KEY", "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "DATABASE_URL");
if (values.pilot || values.check) requireEnv("POSTHOG_PERSONAL_API_KEY", "POSTHOG_PROJECT_ID", "NEXT_PUBLIC_POSTHOG_HOST");

// Clerk's testing token, used by every browser to get past bot protection on sign-up.
process.env.CLERK_PUBLISHABLE_KEY ??= process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
await clerkSetup({ publishableKey: process.env.CLERK_PUBLISHABLE_KEY });

const started = new Date();
const runId = started.toISOString().replace(/\D/g, "").slice(2, 14); // UTC to the second, like 261213140512
const dir = `${ROOT}swarm/runs/${runId}`;
mkdirSync(dir, { recursive: true });
console.log(`Run ${runId}: ${users} AI users, ${concurrency} at a time, budget $${budget.limitUsd.toFixed(2)}, on ${BASE_URL}`);

let stopping = false;
process.on("SIGINT", () => {
  if (stopping) process.exit(130);
  stopping = true;
  console.log("\nStopping: no new users; running sessions finish their current step. Ctrl+C again to quit now.");
});

const reports: UserReport[] = [];
const personas: Persona[] = [];
let next = 1;
let skipped = 0;
async function worker(): Promise<void> {
  while (next <= users && !stopping) {
    if (!budget.canStartUser()) {
      skipped = users - next + 1;
      next = users + 1;
      console.log(`Budget: not starting the last ${skipped} users ($${budget.spentUsd().toFixed(2)} spent).`);
      return;
    }
    const index = next++;
    reports.push(await runUser({ runId, index, budget, personas, logFile: `${dir}/u${index}.log` }));
    writeFileSync(`${dir}/report.json`, JSON.stringify({ runId, baseUrl: BASE_URL, started, reports }, null, 2));
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
await closeBrowser();

let pilot: PilotCheck | undefined;
if (values.pilot || values.check) {
  console.log("\nChecking PostHog…");
  pilot = await checkPilot(reports, started);
}
await closeDatabase();

reports.sort((a, b) => Number(a.key.slice(1)) - Number(b.key.slice(1)));
writeFileSync(`${dir}/report.json`, JSON.stringify({ runId, baseUrl: BASE_URL, started, finished: new Date(), skipped, pilot, reports }, null, 2));
writeFileSync(`${dir}/report.md`, markdown());
console.log(`\n${markdown()}\nReports: ${dir}`);

function markdown(): string {
  const rows = reports.map((r) => {
    const live = r.verified.published.filter((p) => p.opens).map((p) => p.url).join(" ");
    const outcome = [r.verified.signedUp ? "signed up" : "no account", r.verified.sites ? `${r.verified.sites} site(s)` : "", live ? `live: ${live}` : "", r.verified.pro ? "Pro" : ""].filter(Boolean).join(", ");
    const spend = pilot?.costs.find((c) => c.key === r.key);
    const cost = spend ? `$${spend.totalUsd.toFixed(3)}` : `~$${(r.spend.runnerUsd + r.spend.appEstimateUsd).toFixed(3)}`;
    return `| ${r.key} | ${r.persona.name} (${r.persona.persona_type}, patience ${r.persona.patience}, paying ${r.persona.paying}) | ${r.sessions.length} | ${outcome} | ${r.sessions.at(-1)?.end.reason.replace(/\|/g, "/") ?? r.error ?? ""} | ${cost} |`;
  });
  const details = reports.map((r) => `- **${r.key}, ${r.persona.name}:** ${r.summary}${r.mismatches.length ? ` _Checked: ${r.mismatches.join("; ")}._` : ""}${r.error ? ` _Error: ${r.error}_` : ""}`);
  const pilotPart = pilot
    ? `\n## PostHog check\n\n${pilot.lines.map((l) => `- ${l.ok === null ? "" : l.ok ? "PASS " : "FAIL "}${l.text}`).join("\n")}\n\n## Cost\n\n${pilot.costs.map((c) => `- ${c.key}: runner $${c.runnerUsd.toFixed(3)} + app AI $${c.appUsd.toFixed(3)} = $${c.totalUsd.toFixed(3)}`).join("\n")}\n- **Per user: $${pilot.costPerUserUsd.toFixed(3)}. 50 users: about $${pilot.estimateFor50Usd.toFixed(2)}.**\n`
    : "";
  return `# Swarm run ${runId}\n\n${BASE_URL}, ${reports.length} users${skipped ? `, ${skipped} not started (budget)` : ""}, spent about $${budget.spentUsd().toFixed(2)} of $${budget.limitUsd.toFixed(2)}.\n\n| User | Persona | Visits | Checked outcome | Why they stopped | Cost |\n|---|---|---|---|---|---|\n${rows.join("\n")}\n\n${details.join("\n")}\n${pilotPart}`;
}
