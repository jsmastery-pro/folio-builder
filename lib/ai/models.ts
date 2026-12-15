/**
 * The OpenAI models Folio uses. IDs and prices checked on developers.openai.com
 * on 2026-12-10.
 */
export const MODELS = {
  /** First drafts: the stronger model ($2 / $10 per 1M tokens). The `strong` variant of the experiment. */
  draft: "gpt-6.2-sol",
  /** First drafts in the experiment's `fast` variant: the faster model. */
  draftFast: "gpt-6.1-terra",
  /** Chat edits: the faster model ($1 / $5 per 1M tokens). */
  edit: "gpt-6.1-terra",
  /** Rewriting a template for someone: the faster model too, since the design is already done. */
  fill: "gpt-6.1-terra",
} as const;

/** The longest prompt we accept: enough for a pasted resume. */
export const MAX_PROMPT_LENGTH = 8000;
