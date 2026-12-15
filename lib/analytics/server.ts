import "server-only";

import { cookies } from "next/headers";
import { PostHog } from "posthog-node";

import {
  appEnvironment,
  type BaseProperties,
  type EventName,
  type EventProperties,
  personaTypeFromCookies,
  type Simulation,
  SWARM_COOKIE,
} from "./events";

/**
 * Server analytics. The only module on the server that talks to posthog-node.
 */

let client: PostHog | null | undefined;
/** Resolves once `environment` is on every event this client sends, its own included. */
let registered: Promise<void> = Promise.resolve();

/** One PostHog client per server instance. Sends each event right away, for serverless. */
function getClient(): PostHog | null {
  if (client !== undefined) return client;
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
  client =
    token && host
      ? new PostHog(token, {
          host,
          flushAt: 1,
          flushInterval: 0,
          // A flag that doesn't answer in time falls back to its default. The first
          // request from a new server instance takes about 2.5 s, later ones about 0.3 s.
          featureFlagsRequestTimeoutMs: 3000,
          // Uncaught exceptions and unhandled rejections in the Node.js runtime.
          enableExceptionAutocapture: process.env.NEXT_RUNTIME === "nodejs",
        })
      : null;
  // Events the SDK sends by itself (an experiment's `$experiment_exposure`, uncaught
  // exceptions) don't go through trackServer, so they get `environment` from here.
  if (client) registered = client.register({ environment: appEnvironment() }).catch(() => {});
  return client;
}

type ServerEventOptions = {
  /** The Clerk user id, or the visitor's PostHog distinct id. */
  distinctId: string;
  /** From `simulation()`, with the persona type from `requestPersonaType()`. Not simulated when left out. */
  simulation?: Simulation;
  /** Don't create or update a person in PostHog (visitors to published sites). */
  personless?: boolean;
};

function baseProperties(simulation: Simulation = { simulated: false }): BaseProperties {
  return { environment: appEnvironment(), ...simulation };
}

/**
 * The AI-user persona type remembered for this request's browser (`?swarm=`), or null.
 * Reads the request's cookies, so call it before `after()`, not inside it.
 */
export async function requestPersonaType(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(SWARM_COOKIE)?.value;
  return value ? personaTypeFromCookies(`${SWARM_COOKIE}=${value}`) : null;
}

/**
 * Sends a typed event from the server and waits for the upload, so it isn't lost
 * when a serverless function freezes. Call it with `after()` when the response
 * shouldn't wait.
 */
export async function trackServer<E extends EventName>(
  event: E,
  properties: EventProperties<E>,
  { distinctId, simulation, personless }: ServerEventOptions,
): Promise<void> {
  const ph = getClient();
  if (!ph) return;
  await ph.captureImmediate({
    distinctId,
    event,
    properties: { ...properties, ...baseProperties(simulation) },
    // posthog-node 6.8 takes this as a capture option, not a $process_person_profile property.
    ...(personless ? { options: { process_person_profile: false } } : {}),
  });
  if (process.env.NODE_ENV === "development") {
    console.info(`[analytics] ${event} sent to PostHog`);
  }
}

/** Every feature flag Folio reads. Nothing reads a flag by typing its key somewhere else. */
export const FLAGS = {
  /** On for everyone; the payload is the Free plan's AI edits a month. */
  freeAiAllowance: "free-ai-allowance",
  /** Experiment: which model writes a first draft from a prompt, `strong` or `fast`. */
  firstDraftModel: "first-draft-model",
} as const;
export type FlagKey = (typeof FLAGS)[keyof typeof FLAGS];

/**
 * A flag's value (the variant, for an experiment) and payload for one user, evaluated by PostHog. Null when
 * PostHog isn't set up, doesn't answer in time, or the flag is off: callers
 * then use their default.
 */
export async function getFlag(
  key: FlagKey,
  distinctId: string,
  { exposure = false }: { exposure?: boolean } = {},
): Promise<{ variant: string | undefined; payload: unknown } | null> {
  const ph = getClient();
  if (!ph) return null;
  try {
    await registered;
    // `exposure` sends `$feature_flag_called`, which puts the user in an experiment's results.
    const result = await ph.getFeatureFlagResult(key, distinctId, { sendFeatureFlagEvents: exposure });
    return result?.enabled ? { variant: result.variant ?? undefined, payload: result.payload } : null;
  } catch {
    return null;
  }
}

/** Sends a server error to PostHog error tracking. */
export async function captureServerError(
  error: unknown,
  options: { distinctId?: string; simulation?: Simulation; properties?: Record<string, unknown> } = {},
): Promise<void> {
  const ph = getClient();
  if (!ph) return;
  await ph.captureExceptionImmediate(error, {
    distinctId: options.distinctId,
    properties: { ...options.properties, ...baseProperties(options.simulation) },
  });
  if (process.env.NODE_ENV === "development") {
    console.info("[analytics] server error sent to PostHog error tracking");
  }
}

/**
 * Reads the visitor's PostHog distinct id from the posthog-js cookie, so server
 * errors land on the same person as their browser events.
 */
export function distinctIdFromCookies(cookieHeader: string | undefined): string | undefined {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  if (!cookieHeader || !token) return undefined;
  const name = `ph_${token}_posthog=`;
  const raw = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(name));
  if (!raw) return undefined;
  try {
    const value = JSON.parse(decodeURIComponent(raw.slice(name.length))) as {
      distinct_id?: unknown;
    };
    return typeof value.distinct_id === "string" ? value.distinct_id : undefined;
  } catch {
    return undefined;
  }
}

let tracingClient: PostHog | undefined;

/**
 * The posthog-node client for LLM analytics (`@posthog/ai` wraps the OpenAI client
 * with it). Disabled, not missing, when PostHog isn't set up, so the AI still works.
 */
export function llmTracingClient(): PostHog {
  tracingClient ??= getClient() ?? new PostHog("phc_disabled", { disabled: true });
  return tracingClient;
}
