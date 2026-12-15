import "server-only";

import { FLAGS, getFlag } from "@/lib/analytics/server";

import { MODELS } from "./models";
import type { FirstDraftVariant } from "./openai";

/**
 * The `first-draft-model` experiment: which model writes this user's first draft
 * from a prompt. Read when the build starts, which sends the exposure. Anyone
 * outside the experiment, or when PostHog doesn't answer, gets today's stronger
 * model and no variant.
 */
export async function firstDraftModel(userId: string): Promise<{ model: string; variant: FirstDraftVariant | null }> {
  const flag = await getFlag(FLAGS.firstDraftModel, userId, { exposure: true });
  if (flag?.variant === "fast") return { model: MODELS.draftFast, variant: "fast" };
  if (flag?.variant === "strong") return { model: MODELS.draft, variant: "strong" };
  return { model: MODELS.draft, variant: null };
}
