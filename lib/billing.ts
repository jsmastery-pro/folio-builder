import "server-only";

import { auth, clerkClient, createClerkClient } from "@clerk/nextjs/server";
import { cacheLife } from "next/cache";
import { after, connection } from "next/server";

import { db } from "@/lib/db";
import { simulation } from "@/lib/analytics/events";
import { FLAGS, getFlag, requestPersonaType, trackServer } from "@/lib/analytics/server";

import { AI_EDIT_LIMIT, PRO_PLAN, type AiEdits } from "./plans";

/** This calendar month in UTC, as "2026-12". AI edit counts reset when it changes. */
export function currentMonth(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

/** The signed-in user's plan, from their Clerk session. */
export async function isPro(): Promise<boolean> {
  const { has } = await auth();
  return has({ plan: PRO_PLAN });
}

/**
 * The Free plan's AI edits a month for this user: the payload of the
 * `free-ai-allowance` flag in PostHog, or 10 when PostHog can't be reached or the
 * payload isn't a whole number from 0 to 1,000.
 */
export async function freeAiAllowance(userId: string): Promise<number> {
  // The answer is per request (and the SDK reads the clock), so never prerender it.
  await connection();
  return allowanceFromFlag(userId);
}

async function allowanceFromFlag(distinctId: string): Promise<number> {
  const flag = await getFlag(FLAGS.freeAiAllowance, distinctId);
  const value = typeof flag?.payload === "string" ? Number(flag.payload) : flag?.payload;
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 1000 ? value : AI_EDIT_LIMIT.free;
}

/**
 * The Free allowance for pages with no user (/pricing). The flag is on for
 * everyone, so any id gets the same answer. Cached for a few minutes.
 */
export async function publicFreeAiAllowance(): Promise<number> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return allowanceFromFlag("pricing-page");
}

/** This user's AI edits a month: Pro's from the plan, Free's from the flag. */
export async function aiEditLimit(userId: string, pro: boolean): Promise<number> {
  return pro ? AI_EDIT_LIMIT.pro : freeAiAllowance(userId);
}

export async function getAiEdits(userId: string, pro: boolean): Promise<AiEdits> {
  const limit = await aiEditLimit(userId, pro);
  const row = await db.aiUsage.findUnique({ where: { userId_month: { userId, month: currentMonth() } } });
  return { left: Math.max(0, limit - (row?.count ?? 0)), limit };
}

/**
 * Takes one AI edit from this month's allowance, in one statement, so two requests
 * at once can't both take the last one. Returns what's left after it, and the
 * month's number either way.
 */
export async function reserveAiEdit(
  userId: string,
  pro: boolean,
): Promise<{ ok: true; left: number; limit: number; month: string } | { ok: false; limit: number }> {
  const limit = await aiEditLimit(userId, pro);
  const month = currentMonth();
  if (limit < 1) return { ok: false, limit };
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "AiUsage" ("userId", "month", "count", "updatedAt")
    VALUES (${userId}, ${month}, 1, now())
    ON CONFLICT ("userId", "month") DO UPDATE
      SET "count" = "AiUsage"."count" + 1, "updatedAt" = now()
      WHERE "AiUsage"."count" < ${limit}
    RETURNING "count"`;
  const count = rows[0]?.count;
  if (count === undefined) return { ok: false, limit };
  return { ok: true, left: limit - count, limit, month };
}

/** Gives an edit back when the request failed before it changed anything. */
export async function refundAiEdit(userId: string, month: string): Promise<void> {
  await db.aiUsage.updateMany({ where: { userId, month, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}

/**
 * Clerk's Backend API for cached functions: `clerkClient()` reads the request,
 * which a cached function can't.
 */
function backendClient() {
  return createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
}

/**
 * Whether a user is on Pro, asked from Clerk's Backend API. For pages served
 * without a session (the published site's badge). Cached for about a minute.
 */
export async function isProUser(userId: string): Promise<boolean> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  try {
    const client = backendClient();
    const subscription = await client.billing.getUserBillingSubscription(userId);
    return subscription.subscriptionItems.some(
      (item) => item.plan?.slug === PRO_PLAN && (item.status === "active" || item.status === "past_due"),
    );
  } catch {
    // No subscription (or Clerk didn't answer): treat as free, which only shows the badge.
    return false;
  }
}

/** The Pro plan's Clerk id, which the checkout needs. Null until the plan exists in Clerk. */
export async function getProPlanId(): Promise<string | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  try {
    const client = backendClient();
    const { data } = await client.billing.getPlanList({ payerType: "user" });
    return data.find((plan) => plan.slug === PRO_PLAN)?.id ?? null;
  } catch (error) {
    console.error("[billing] Couldn’t read plans from Clerk", error instanceof Error ? error.message : error);
    return null;
  }
}

/**
 * Sends `subscription_started` the first time we see a user on Pro. Called when
 * the app loads for them (dashboard, editor) and right after checkout, so it's
 * detected in the app, without a webhook.
 */
export async function noteSubscription(userId: string, pro: boolean): Promise<void> {
  if (!pro) return;
  // The swarm cookie is request data, so it's read now, before the response.
  const personaType = await requestPersonaType();
  after(async () => {
    const created = await db.subscriptionStart.createMany({ data: [{ userId, plan: PRO_PLAN }], skipDuplicates: true });
    if (!created.count) return;
    // Request data isn't available after the response, so the user comes from the Backend API.
    const user = await (await clerkClient()).users.getUser(userId).catch(() => null);
    await trackServer(
      "subscription_started",
      { plan: PRO_PLAN },
      { distinctId: userId, simulation: simulation(user?.primaryEmailAddress?.emailAddress, personaType) },
    );
  });
}

/** The answer to an AI request when this month's edits are used up. */
export function outOfAiEdits(pro: boolean, limit: number): Response {
  return Response.json(
    pro
      ? {
          error: `You’ve used all ${AI_EDIT_LIMIT.pro} AI edits this month. They come back on the 1st. Editing by hand is always free.`,
        }
      : { error: "You’re out of AI edits this month. Editing by hand is always free.", paywall: "ai_limit" },
    { status: 402, headers: { "x-ai-edits-left": "0", "x-ai-edits-limit": String(limit) } },
  );
}

/** True for stream events that change the page; after one, a failed request still counts. */
export function changesPage(event: { type: string }): boolean {
  return event.type === "change" || event.type === "element";
}
