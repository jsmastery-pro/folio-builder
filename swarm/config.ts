import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Settings for the AI-user runner. Secrets come from the app's `.env.local`;
 * the SWARM_* variables are optional (see `.env.example`).
 */

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
for (const file of [".env.local", ".env"]) {
  if (existsSync(`${ROOT}${file}`)) process.loadEnvFile(`${ROOT}${file}`);
}

function numberFromEnv(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/** The site the AI users visit: your own dev server by default. Set SWARM_BASE_URL to your own deployment to test it live. */
export const BASE_URL = (process.env.SWARM_BASE_URL?.trim() || "http://localhost:3000").replace(/\/$/, "");

/** No run may have more users than this, whatever `--users` says. */
export const MAX_USERS = numberFromEnv("SWARM_MAX_USERS", 50);

/** A run stops starting users, and then stops their sessions, when its spend reaches this. */
export const DEFAULT_BUDGET_USD = numberFromEnv("SWARM_BUDGET_USD", 10);

/** The fast model writes personas and drives the browser. Same model the app uses for edits. */
export const MODEL = "gpt-6.1-terra";
/** Dollars per 1M tokens (checked on developers.openai.com on 2026-12-10, like lib/ai/models.ts). */
export const PRICE = { input: 1, cachedInput: 0.1, output: 5 };

/**
 * What one AI request in the app costs, for the budget while the run is going.
 * From PostHog's `$ai_generation` costs over the last 7 days (2026-12-13): a first
 * draft about $0.05, an edit or template fill about $0.014. Rounded up.
 * The pilot replaces these with the real costs from PostHog.
 */
export const APP_COST_ESTIMATE = { build: 0.07, edit: 0.02 };

/** One session ends after this many actions or minutes, if the AI user hasn't stopped by then. */
export const MAX_STEPS = 70;
export const MAX_SESSION_MINUTES = 15;

/** How much of the page snapshot the model sees each step. */
export const MAX_SNAPSHOT_CHARS = 24_000;

/** AI users run this many at a time. */
export const DEFAULT_CONCURRENCY = 3;

/** Every AI user's email starts with this, so the cleanup script finds only them. */
export const EMAIL_PREFIX = "folio-swarm+clerk_test_";

/** Clerk's test values: the code for any `+clerk_test` email, and Stripe's test card. */
export const TEST_CODE = "424242";
export const TEST_CARD = { number: "4242 4242 4242 4242", expiry: "12 / 34", cvc: "123", zip: "10001" };

export function requireEnv(...names: string[]): void {
  const missing = names.filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    console.error(`Missing in .env.local: ${missing.join(", ")}`);
    process.exit(1);
  }
}
