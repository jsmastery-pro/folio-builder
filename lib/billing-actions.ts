"use server";

import { auth } from "@clerk/nextjs/server";

import { getAiEdits, noteSubscription } from "./billing";
import { PRO_PLAN, type AiEdits } from "./plans";

/**
 * The plan and this month's AI edits, read again after checkout (once the
 * browser's session has the new plan). Sends `subscription_started` the first
 * time it sees Pro.
 */
export async function refreshPlanAction(): Promise<{ pro: boolean; edits: AiEdits }> {
  const { userId, has } = await auth.protect();
  const pro = has({ plan: PRO_PLAN });
  await noteSubscription(userId, pro);
  return { pro, edits: await getAiEdits(userId, pro) };
}
