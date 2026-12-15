/**
 * Every analytics event Folio sends, and its properties.
 *
 * This is the only place event names are written. Send events with `track()`
 * from `lib/analytics/client.ts` (browser) or `trackServer()` from
 * `lib/analytics/server.ts` (server). Both add `environment` and `simulated`,
 * and `persona_type` for AI users.
 */

export type AppEnvironment = "dev" | "prod";

/** Added to every event by the helpers. */
export type BaseProperties = {
  environment: AppEnvironment;
  /** True for AI users (`?swarm=`) and test accounts (`+clerk_test` emails). */
  simulated: boolean;
  /** AI users only: the persona type from `?swarm=<persona type>`. */
  persona_type?: string;
};

/** How an event's sender is marked: the simulated part of `BaseProperties`. */
export type Simulation = Pick<BaseProperties, "simulated" | "persona_type">;

export type SiteStart = "prompt" | "template";
export type EditKind = "text" | "style" | "theme" | "section" | "image" | "link" | "page";
export type PaywallReason = "ai_limit" | "badge" | "stats";

/** Events sent to the main "Folio" PostHog project. */
export type EventMap = {
  /** Funnel step 1: the landing page prompt box was submitted. */
  prompt_submitted: {
    used_example: boolean;
    prompt_length: number;
  };
  /** Funnel step 2: a new account was created. Sent once per account. */
  signed_up: {
    had_waiting_prompt: boolean;
  };
  /** Funnel step 3: a first draft finished, from a prompt or a template. */
  site_generated: {
    site_id: string;
    start: SiteStart;
    template?: string;
    model: string;
    /** First drafts from a prompt: the `first-draft-model` experiment's variant. */
    first_draft_model?: "strong" | "fast";
    sections: number;
    duration_ms: number;
  };
  /**
   * A build finished in the editor. Sent from the browser so PostHog's survey
   * rules can see it: it triggers the "How close is this" survey.
   */
  site_build_finished: {
    site_id: string;
    start: SiteStart;
  };
  /** Funnel step 4: one edit by hand. Sent once per edit, never per keystroke. */
  site_edited: {
    site_id: string;
    kind: EditKind;
  };
  /** An AI chat edit was applied to the page. */
  ai_edit_applied: {
    site_id: string;
    scope: "page" | "selection";
    model: string;
    tools: string[];
  };
  /** Funnel step 5: the draft was published. */
  site_published: {
    site_id: string;
    first_publish: boolean;
  };
  paywall_shown: {
    reason: PaywallReason;
  };
  checkout_started: {
    source: string;
  };
  subscription_started: {
    plan: string;
  };
  /** A view of a published site. Sent by our server only, without a person profile for the visitor. */
  site_viewed: {
    site_id: string;
    referrer: string | null;
    utm_source: string | null;
  };
};

export type EventName = keyof EventMap;
export type EventProperties<E extends EventName> = EventMap[E];

/** The PostHog `environment` value for this deployment. Only Vercel production is `prod`. */
export function appEnvironment(): AppEnvironment {
  return process.env.NEXT_PUBLIC_VERCEL_ENV === "production" ? "prod" : "dev";
}

/** AI users and test accounts sign up with `+clerk_test` emails. */
export function isSimulatedEmail(email: string | null | undefined): boolean {
  // Clerk treats any `+clerk_test` subaddress as a test email: `ana+clerk_test@…`
  // and `ana+clerk_test_123@…` both count.
  return !!email && /\+clerk_test[^@]*@/i.test(email);
}

/**
 * AI users open the site with `?swarm=<persona type>` on any page. The proxy (and
 * the published-page route, which the proxy skips) remembers it in a cookie, and
 * every event from that browser is then simulated, with the persona type.
 */
export const SWARM_PARAM = "swarm";
/** Not httpOnly: the browser reads it to mark its own events. It holds no secret. */
export const SWARM_COOKIE = "folio_swarm";
const SWARM_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
const PERSONA_TYPE = /^[a-z0-9][a-z0-9_-]{0,39}$/;

/** A persona type like `job-seeker`, or null for anything else. */
export function parsePersonaType(value: string | null | undefined): string | null {
  const type = value?.trim().toLowerCase();
  return type && PERSONA_TYPE.test(type) ? type : null;
}

/** The persona type in a `Cookie` header (or `document.cookie`), if any. */
export function personaTypeFromCookies(cookieHeader: string | null | undefined): string | null {
  const prefix = `${SWARM_COOKIE}=`;
  const raw = cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return raw ? parsePersonaType(raw.slice(prefix.length)) : null;
}

/** The `Set-Cookie` value that remembers a persona type for 30 days. */
export function swarmCookieHeader(personaType: string, secure: boolean): string {
  return `${SWARM_COOKIE}=${personaType}; Path=/; Max-Age=${SWARM_COOKIE_MAX_AGE}; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** Simulated for a `+clerk_test` email or a swarm persona; the persona type when there is one. */
export function simulation(email: string | null | undefined, personaType: string | null): Simulation {
  return personaType
    ? { simulated: true, persona_type: personaType }
    : { simulated: isSimulatedEmail(email) };
}
