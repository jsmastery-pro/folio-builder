import type { FontName } from "@/lib/site/fonts";

/**
 * Keeps AI-written headings from breaking mid-word on phones. The model sizes
 * headlines for the desktop look and often forgets that one long word in a wide
 * display font is wider than a phone. For each h1-h4 whose longest word would
 * not fit, the phone size steps down to one that does, and an `sm:` class keeps
 * the original size from 640px up, so larger screens look the same.
 */

/** Usable heading width on a 390px phone, after page and card padding. */
const PHONE_WIDTH = 300;

/** Average width of one character in em, at the font's boldest weight: [lowercase, uppercase]. */
const DEFAULT_WIDTH: [number, number] = [0.62, 0.76];
const WIDE_FONTS: Partial<Record<FontName, [number, number]>> = {
  Syne: [0.95, 1.22],
  Unbounded: [0.77, 0.89],
  "Archivo Black": [0.64, 0.78],
};

/** Tailwind's font sizes in px, smallest first. */
const STEPS = [
  ["xs", 12],
  ["sm", 14],
  ["base", 16],
  ["lg", 18],
  ["xl", 20],
  ["2xl", 24],
  ["3xl", 30],
  ["4xl", 36],
  ["5xl", 48],
  ["6xl", 60],
  ["7xl", 72],
  ["8xl", 96],
  ["9xl", 128],
] as const;
const SMALLEST_FIT = 5; // text-2xl: below this a heading stops looking like one.

const SIZE_CLASS = /^text-(xs|sm|base|lg|xl|[2-9]xl|\[(\d*\.?\d+)(px|rem)\])$/;
const SM_SIZE_CLASS = /^sm:text-(xs|sm|base|lg|xl|[2-9]xl|\[[^\]]+\])$/;

function sizeInPx(token: string): number | null {
  const match = SIZE_CLASS.exec(token);
  if (!match) return null;
  if (match[2]) return Number(match[2]) * (match[3] === "rem" ? 16 : 1);
  return STEPS.find(([name]) => name === match[1])?.[1] ?? null;
}

function longestWord(html: string): number {
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z]+;|&#\d+;/gi, "x");
  return Math.max(0, ...text.split(/[\s\-‐–—/]+/).map((word) => [...word].length));
}

/** Returns the HTML with every heading's phone size small enough for its longest word. */
export function fitHeadingsForPhones(html: string, displayFont: FontName): string {
  const [lower, upper] = WIDE_FONTS[displayFont] ?? DEFAULT_WIDTH;
  return html.replace(/<(h[1-4])\b([^>]*)>([\s\S]*?)<\/\1>/gi, (whole, tag: string, attrs: string, inner: string) => {
    const classMatch = /\bclass="([^"]*)"/.exec(attrs);
    if (!classMatch) return whole;
    const tokens = classMatch[1].split(/\s+/).filter(Boolean);
    const base = tokens.find((t) => sizeInPx(t) !== null);
    if (!base) return whole;

    const perChar = tokens.includes("uppercase") ? upper : lower;
    const chars = longestWord(inner);
    const fits = (px: number) => chars * px * perChar <= PHONE_WIDTH;
    const px = sizeInPx(base)!;
    if (fits(px)) return whole;

    let step = SMALLEST_FIT;
    for (let i = STEPS.length - 1; i >= SMALLEST_FIT; i--) {
      if (STEPS[i][1] < px && fits(STEPS[i][1])) {
        step = i;
        break;
      }
    }
    const smaller = `text-${STEPS[step][0]}`;
    if (sizeInPx(smaller)! >= px) return whole;

    const next = tokens.map((t) => (t === base ? smaller : t));
    if (!tokens.some((t) => SM_SIZE_CLASS.test(t))) next.push(`sm:${base}`);
    const newAttrs = attrs.replace(classMatch[0], `class="${next.join(" ")}"`);
    return `<${tag}${newAttrs}>${inner}</${tag}>`;
  });
}
