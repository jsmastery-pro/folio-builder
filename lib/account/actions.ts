"use server";

import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";

import { simulation } from "@/lib/analytics/events";
import { db } from "@/lib/db";
import { requestPersonaType, trackServer } from "@/lib/analytics/server";

import { NEW_ACCOUNT_WINDOW_MS } from "./constants";

/**
 * Sends `signed_up` once per account. A `SignUpRecord` row is the lock: only the
 * call that creates it sends the event, so two calls at once can't both send it.
 * The flag in the user's Clerk metadata lets the browser skip the call next time.
 * Accounts older than a day are marked without an event, so they don't count as
 * new sign-ups.
 */
export async function recordSignUp(input: { hadWaitingPrompt: boolean }): Promise<void> {
  const { userId } = await auth.protect();
  const user = await currentUser();
  if (!user || user.publicMetadata.signupTracked === true) return;

  // Claim the row first: a lost event is better than a counted-twice sign-up.
  const claimed = await db.signUpRecord.createMany({ data: [{ userId }], skipDuplicates: true });
  const client = await clerkClient();
  await client.users.updateUserMetadata(userId, { publicMetadata: { signupTracked: true } });
  if (!claimed.count) return;

  if (Date.now() - user.createdAt > NEW_ACCOUNT_WINDOW_MS) return;

  const email = user.primaryEmailAddress?.emailAddress ?? "";
  await trackServer(
    "signed_up",
    { had_waiting_prompt: input.hadWaitingPrompt === true },
    { distinctId: userId, simulation: simulation(email, await requestPersonaType()) },
  );
}
