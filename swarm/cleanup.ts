import { parseArgs } from "node:util";

import { EMAIL_PREFIX, requireEnv } from "./config.ts";
import { closeDatabase, deleteAppData, deleteClerkUser, listSwarmUsers } from "./services.ts";

/**
 * Deletes the AI users (Clerk accounts whose email starts with EMAIL_PREFIX) and
 * everything the app stored for them: sites and their versions, AI usage, sign-up
 * and subscription records. Lists them first; deletes only with --yes.
 * PostHog keeps their events: that's the data the run was for.
 */
const { values } = parseArgs({ options: { run: { type: "string" }, yes: { type: "boolean", default: false } } });
requireEnv("CLERK_SECRET_KEY", "DATABASE_URL");

const users = await listSwarmUsers(values.run);
console.log(`${users.length} AI users${values.run ? ` from run ${values.run}` : ""} (emails starting with ${EMAIL_PREFIX}${values.run ? `${values.run}_` : ""}).`);
for (const u of users) console.log(`  ${u.email}  ${u.id}`);

if (!values.yes) {
  if (users.length) console.log("\nNothing deleted. Run again with --yes to delete them and their sites.");
} else {
  let failed = 0;
  for (const u of users) {
    const deleted = await deleteAppData(u.id);
    const gone = await deleteClerkUser(u.id);
    if (!gone) failed++;
    console.log(`${gone ? "deleted" : "FAILED to delete"} ${u.email}${Object.keys(deleted).length ? ` (${Object.entries(deleted).map(([t, n]) => `${t} ${n}`).join(", ")})` : ""}`);
  }
  await closeDatabase();
  console.log(failed ? `${failed} Clerk users couldn't be deleted.` : "Done.");
  process.exitCode = failed ? 1 : 0;
}
