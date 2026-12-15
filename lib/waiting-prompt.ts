/**
 * The prompt someone typed on the landing page before they had an account.
 * Kept in the browser so sign-up (even through Google or GitHub) can pick it up,
 * with the template they picked, if any.
 */

const KEY = "folio:waiting-prompt";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

type Stored = { prompt: string; savedAt: number; template?: string };

export function saveWaitingPrompt(prompt: string, template?: string): void {
  try {
    const value: Stored = { prompt, savedAt: Date.now(), ...(template ? { template } : {}) };
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Storage can be blocked (private mode, settings). The prompt is a convenience, not required.
  }
}

export function readWaitingPrompt(): string | null {
  return readStored()?.prompt ?? null;
}

/** The template picked with the waiting prompt. Check it with `isTemplateId` before use. */
export function readWaitingTemplate(): string | null {
  return readStored()?.template ?? null;
}

function readStored(): Stored | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Stored>;
    if (typeof value.prompt !== "string" || typeof value.savedAt !== "number") return null;
    if (Date.now() - value.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    return {
      prompt: value.prompt,
      savedAt: value.savedAt,
      ...(typeof value.template === "string" ? { template: value.template } : {}),
    };
  } catch {
    return null;
  }
}

export function clearWaitingPrompt(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
