// Runs before `next build` on Vercel (see vercel.json).
//
// Production deployments apply any new migrations to the production database
// before the new code goes live. Preview deployments skip this: they must never
// change a database a pull request hasn't been merged into.
import { spawnSync } from "node:child_process";

const target = process.env.VERCEL_ENV;

if (target !== "production") {
  console.log(`Skipping database migrations (VERCEL_ENV is "${target ?? "unset"}", not "production").`);
  process.exit(0);
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing, so the migrations can't run. Add it to the Vercel project for production.");
  process.exit(1);
}

console.log("Applying database migrations to the production database…");
const result = spawnSync("pnpm", ["exec", "prisma", "migrate", "deploy"], { stdio: "inherit", shell: process.platform === "win32" });
process.exit(result.status ?? 1);
