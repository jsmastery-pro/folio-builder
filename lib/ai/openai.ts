import "server-only";

import { OpenAI } from "@posthog/ai/openai";

import { appEnvironment, type Simulation } from "@/lib/analytics/events";
import { llmTracingClient } from "@/lib/analytics/server";

/**
 * The OpenAI client. Every call goes through PostHog's wrapper, which sends an
 * `$ai_generation` event (model, tokens, cost, latency) for LLM analytics.
 */

export class AiUnavailableError extends Error {
  constructor() {
    super("The AI isn't set up: OPENAI_API_KEY is missing.");
    this.name = "AiUnavailableError";
  }
}

let client: OpenAI | undefined;

export function openai(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new AiUnavailableError();
  client ??= new OpenAI({ apiKey, posthog: llmTracingClient() });
  return client;
}

/** Who is calling and which trace a call belongs to. */
export type AiContext = {
  userId: string;
  /** Test account or AI user: goes on every `$ai_generation`, like on our own events. */
  simulation: Simulation;
  siteId: string;
  /** One trace per build or per chat request. */
  traceId: string;
  signal?: AbortSignal;
  /** First drafts only: the model the `first-draft-model` experiment picked, and its variant. */
  draft?: { model: string; variant: FirstDraftVariant | null };
};

export type FirstDraftVariant = "strong" | "fast";

/** The tracing options for one call. */
export function tracing(ctx: AiContext, properties: Record<string, string | number | boolean>) {
  return {
    posthogDistinctId: ctx.userId,
    posthogTraceId: ctx.traceId,
    posthogCaptureImmediate: true,
    posthogProperties: {
      ...properties,
      site_id: ctx.siteId,
      ...(ctx.draft?.variant ? { first_draft_model: ctx.draft.variant } : {}),
      environment: appEnvironment(),
      ...ctx.simulation,
    },
  };
}
