import posthog, { type CaptureResult } from "posthog-js";

import {
  appEnvironment,
  type BaseProperties,
  type EventName,
  type EventProperties,
  personaTypeFromCookies,
} from "./events";

/**
 * Browser analytics. The only module in the browser that talks to posthog-js.
 */

let started = false;

/** Starts PostHog in the browser. Called once from `instrumentation-client.ts`. */
export function initBrowserAnalytics(): void {
  if (started) return;

  // Leave the client uninitialized rather than passing an empty or placeholder key.
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  if (!token) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is missing, so no analytics events are sent.",
      );
    }
    return;
  }

  posthog.init(token, {
    api_host: "/ingest",
    ui_host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.includes("eu.")
      ? "https://eu.posthog.com"
      : "https://us.posthog.com",
    defaults: "2026-08-30",
    // Unhandled errors and promise rejections go to error tracking.
    capture_exceptions: true,
    // Runs on every event posthog-js sends, the first $pageview and survey answers included.
    before_send: markAiUser,
  });

  // Super properties: added to every browser event, $pageview included. `simulated`
  // is kept across page loads, so a test account's first $pageview after a reload
  // stays marked; `setSimulated` and `resetUser` change it.
  posthog.register({ environment: appEnvironment() } satisfies Partial<BaseProperties>);
  posthog.register_once({ simulated: false } satisfies Partial<BaseProperties>);
  started = true;
}

/** The AI-user persona type remembered in this browser's swarm cookie, or null. */
export function currentPersonaType(): string | null {
  return typeof document === "undefined" ? null : personaTypeFromCookies(document.cookie);
}

/**
 * Marks an event from an AI user's browser as simulated, with the persona type. The
 * cookie wins over `setSimulated(false)` and sign-out, so the marking can't be lost.
 */
function markAiUser(event: CaptureResult | null): CaptureResult | null {
  const personaType = currentPersonaType();
  if (!event || !personaType) return event;
  const marking: Partial<BaseProperties> = { simulated: true, persona_type: personaType };
  return { ...event, properties: { ...event.properties, ...marking } };
}

/** Sends a typed event from the browser. */
export function track<E extends EventName>(event: E, properties: EventProperties<E>): void {
  if (!started) return;
  posthog.capture(event, properties);
}

/** Sends a caught error to PostHog error tracking. */
export function captureError(error: unknown, properties?: Record<string, unknown>): void {
  if (!started) return;
  posthog.captureException(error, properties);
}

/** Marks every later event from this browser as simulated (AI users, test accounts). */
export function setSimulated(simulated: boolean): void {
  if (!started) return;
  posthog.register({ simulated });
}

/** Links this browser's events to a signed-in user. */
export function identifyUser(userId: string, properties?: Record<string, unknown>): void {
  if (!started) return;
  posthog.identify(userId, properties);
}

/** True when this browser's events are linked to a user, even from an earlier visit. */
export function isIdentified(): boolean {
  if (!started) return false;
  return posthog.get_property("$user_state") === "identified";
}

/** Forgets the signed-in user, for sign-out. */
export function resetUser(): void {
  if (!started) return;
  posthog.reset();
  posthog.register({ environment: appEnvironment(), simulated: false } satisfies BaseProperties);
}
