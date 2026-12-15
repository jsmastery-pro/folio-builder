/**
 * What each plan gets. Which plan a user is on always comes from Clerk
 * (`has({ plan: PRO_PLAN })`), never from our database.
 */

/** The Pro plan's key in Clerk Billing. */
export const PRO_PLAN = "pro";

/**
 * AI edits a month. Every AI request is one: a first draft, a template fill or a
 * chat edit. Free's number comes from the `free-ai-allowance` flag; this 10 is
 * its fallback.
 */
export const AI_EDIT_LIMIT = { free: 10, pro: 200 } as const;

/** Free users see this many days of visitor stats; Pro sees the full history. */
export const FREE_STATS_DAYS = 7;

/** AI edits left this month, and the plan's monthly number. */
export type AiEdits = { left: number; limit: number };
