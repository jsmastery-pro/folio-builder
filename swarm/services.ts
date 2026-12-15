import pg from "pg";

import { EMAIL_PREFIX } from "./config.ts";

/* Clerk Backend API: find and delete AI users. */

const CLERK = "https://api.clerk.com/v1";
const clerkHeaders = () => ({ Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}` });

export type ClerkUser = { id: string; email: string; createdAt: number };

type ClerkUserJson = { id: string; created_at: number; email_addresses: { email_address: string }[] };

function toUser(u: ClerkUserJson): ClerkUser {
  return { id: u.id, email: u.email_addresses[0]?.email_address ?? "", createdAt: u.created_at };
}

export async function findUserByEmail(email: string): Promise<ClerkUser | null> {
  const response = await fetch(`${CLERK}/users?email_address=${encodeURIComponent(email)}`, { headers: clerkHeaders() });
  if (!response.ok) throw new Error(`Clerk answered ${response.status} when looking up a user.`);
  const users = (await response.json()) as ClerkUserJson[];
  return users[0] ? toUser(users[0]) : null;
}

/** Every AI user in this Clerk instance (emails starting with EMAIL_PREFIX), or one run's. */
export async function listSwarmUsers(runId?: string): Promise<ClerkUser[]> {
  const prefix = runId ? `${EMAIL_PREFIX}${runId}_` : EMAIL_PREFIX;
  const found: ClerkUser[] = [];
  for (let offset = 0; ; offset += 100) {
    const response = await fetch(`${CLERK}/users?query=${encodeURIComponent("folio-swarm")}&limit=100&offset=${offset}`, { headers: clerkHeaders() });
    if (!response.ok) throw new Error(`Clerk answered ${response.status} when listing users.`);
    const page = ((await response.json()) as ClerkUserJson[]).map(toUser);
    found.push(...page.filter((u) => u.email.toLowerCase().startsWith(prefix)));
    if (page.length < 100) return found;
  }
}

export async function deleteClerkUser(id: string): Promise<boolean> {
  const response = await fetch(`${CLERK}/users/${id}`, { method: "DELETE", headers: clerkHeaders() });
  return response.ok || response.status === 404;
}

/* The app's database: read what AI users made, and delete it. */

let db: pg.Client | undefined;

async function database(): Promise<pg.Client> {
  if (!db) {
    db = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
  }
  return db;
}

export async function closeDatabase(): Promise<void> {
  await db?.end().catch(() => {});
  db = undefined;
}

export type SiteRow = { id: string; name: string; slug: string | null; publishedAt: Date | null };

export async function sitesOf(userId: string): Promise<SiteRow[]> {
  const { rows } = await (await database()).query<SiteRow>(
    'SELECT id, name, slug, "publishedAt" FROM "Site" WHERE "userId" = $1 ORDER BY "createdAt"',
    [userId],
  );
  return rows;
}

/** The app records a Pro subscription here the first time it sees the user on Pro. */
export async function appSawPro(userId: string): Promise<boolean> {
  const { rowCount } = await (await database()).query('SELECT 1 FROM "SubscriptionStart" WHERE "userId" = $1', [userId]);
  return (rowCount ?? 0) > 0;
}

export async function aiEditsUsed(userId: string): Promise<number> {
  const { rows } = await (await database()).query<{ count: number }>('SELECT COALESCE(SUM(count), 0)::int AS count FROM "AiUsage" WHERE "userId" = $1', [userId]);
  return rows[0]?.count ?? 0;
}

/** Deletes everything the app stored for a user. Site versions go with their site. */
export async function deleteAppData(userId: string): Promise<Record<string, number>> {
  const client = await database();
  const deleted: Record<string, number> = {};
  for (const table of ["Site", "AiUsage", "SubscriptionStart", "SignUpRecord"]) {
    const { rowCount } = await client.query(`DELETE FROM "${table}" WHERE "userId" = $1`, [userId]);
    if (rowCount) deleted[table] = rowCount;
  }
  return deleted;
}

/* PostHog's query API, read only (a personal API key with Query Read). */

/** HogQL returns 100 rows unless the query sets a LIMIT: grouped queries must set one. */
export async function posthogQuery<Row extends unknown[] = unknown[]>(sql: string): Promise<Row[]> {
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace("://us.i.posthog.com", "://us.posthog.com").replace("://eu.i.posthog.com", "://eu.posthog.com");
  const response = await fetch(`${host}/api/projects/${process.env.POSTHOG_PROJECT_ID}/query/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.POSTHOG_PERSONAL_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: { kind: "HogQLQuery", query: sql }, refresh: "force_blocking" }),
  });
  if (!response.ok) throw new Error(`PostHog answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return ((await response.json()) as { results: Row[] }).results;
}
