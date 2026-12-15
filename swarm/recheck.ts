import { readFileSync } from "node:fs";

import { requireEnv, ROOT } from "./config.ts";
import { checkPilot } from "./pilot.ts";
import type { UserReport } from "./user.ts";

/** Runs the PostHog check again for a finished run, without new users: pnpm swarm:recheck <run id> */
const runId = process.argv[2];
if (!runId || !/^\d+$/.test(runId)) {
  console.error("Usage: pnpm swarm:recheck <run id>   (a folder name in swarm/runs/)");
  process.exitCode = 1;
} else {
  requireEnv("POSTHOG_PERSONAL_API_KEY", "POSTHOG_PROJECT_ID", "NEXT_PUBLIC_POSTHOG_HOST");
  const run = JSON.parse(readFileSync(`${ROOT}swarm/runs/${runId}/report.json`, "utf8")) as { started: string; reports: UserReport[] };
  const result = await checkPilot(run.reports, new Date(run.started));
  for (const c of result.costs) console.log(`${c.key}: runner $${c.runnerUsd.toFixed(3)} + app AI $${c.appUsd.toFixed(3)} = $${c.totalUsd.toFixed(3)}`);
  console.log(`Per user: $${result.costPerUserUsd.toFixed(3)}. 50 users: about $${result.estimateFor50Usd.toFixed(2)}.`);
}
