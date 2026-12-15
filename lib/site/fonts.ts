/**
 * The fonts a portfolio can use: Google Fonts only, so a published page loads them
 * with one stylesheet link and no JavaScript. Names and pairings follow
 * docs/prototype/editor.html.
 */

type FontKind = "sans" | "serif" | "mono" | "display";

export const FONTS = {
  Geist: { kind: "sans", weights: "400;500;600;700;800" },
  Inter: { kind: "sans", weights: "400;500;600;700;800" },
  "Inter Tight": { kind: "sans", weights: "400;500;600;700;800" },
  Fraunces: { kind: "serif", weights: "400;500;600;700;800" },
  "Space Grotesk": { kind: "sans", weights: "400;500;600;700" },
  "JetBrains Mono": { kind: "mono", weights: "400;500;700" },
  "EB Garamond": { kind: "serif", weights: "400;500;600;700;800" },
  Karla: { kind: "sans", weights: "400;500;600;700;800" },
  "Plus Jakarta Sans": { kind: "sans", weights: "400;500;600;700;800" },
  Syne: { kind: "sans", weights: "400;500;600;700;800" },
  Manrope: { kind: "sans", weights: "400;500;600;700;800" },
  "Cormorant Garamond": { kind: "serif", weights: "400;500;600;700" },
  "Bebas Neue": { kind: "display", weights: "400" },
  "Playfair Display": { kind: "serif", weights: "400;500;600;700;800" },
  "DM Sans": { kind: "sans", weights: "400;500;600;700" },
  "Young Serif": { kind: "serif", weights: "400" },
  Figtree: { kind: "sans", weights: "400;500;600;700;800" },
  "Instrument Serif": { kind: "serif", weights: "400" },
  "Instrument Sans": { kind: "sans", weights: "400;500;600;700" },
  "Bricolage Grotesque": { kind: "sans", weights: "400;600;800" },
  Unbounded: { kind: "display", weights: "400;500;800" },
  Newsreader: { kind: "serif", weights: "400;500;600;700" },
  "DM Serif Display": { kind: "serif", weights: "400" },
  Lora: { kind: "serif", weights: "400;500;600;700" },
  Outfit: { kind: "sans", weights: "400;500;600;700;800" },
  Sora: { kind: "sans", weights: "400;500;600;700;800" },
  Urbanist: { kind: "sans", weights: "400;500;600;700;800" },
  Archivo: { kind: "sans", weights: "400;500;600;700;800" },
  "Archivo Black": { kind: "display", weights: "400" },
  Anton: { kind: "display", weights: "400" },
  "IBM Plex Sans": { kind: "sans", weights: "400;500;600;700" },
  "IBM Plex Mono": { kind: "mono", weights: "400;500;600;700" },
  "Space Mono": { kind: "mono", weights: "400;700" },
  "Work Sans": { kind: "sans", weights: "400;500;600;700;800" },
  Onest: { kind: "sans", weights: "400;500;600;700;800" },
  Gloock: { kind: "serif", weights: "400" },
  "Bodoni Moda": { kind: "serif", weights: "400;500;600;700;800" },
  Spectral: { kind: "serif", weights: "400;500;600;700;800" },
  "Crimson Pro": { kind: "serif", weights: "400;500;600;700;800" },
  "Familjen Grotesk": { kind: "sans", weights: "400;500;600;700" },
  "Red Hat Display": { kind: "sans", weights: "400;500;600;700;800" },
  Epilogue: { kind: "sans", weights: "400;500;600;700;800" },
} as const satisfies Record<string, { kind: FontKind; weights: string }>;

export type FontName = keyof typeof FONTS;

export const FONT_NAMES = Object.keys(FONTS) as [FontName, ...FontName[]];

/** Display and body font pairs offered in the Look tab. */
export const PAIRINGS: { name: string; display: FontName; body: FontName }[] = [
  { name: "Modern", display: "Geist", body: "Geist" },
  { name: "Swiss", display: "Inter Tight", body: "Inter" },
  { name: "Editorial", display: "Fraunces", body: "Inter" },
  { name: "Tech", display: "Space Grotesk", body: "JetBrains Mono" },
  { name: "Classic", display: "EB Garamond", body: "Karla" },
  { name: "Friendly", display: "Plus Jakarta Sans", body: "Plus Jakarta Sans" },
  { name: "Bold", display: "Syne", body: "Manrope" },
  // The prototype uses Satoshi here, which isn't on Google Fonts.
  { name: "Studio", display: "Onest", body: "Onest" },
  { name: "Elegant", display: "Cormorant Garamond", body: "Manrope" },
  { name: "Poster", display: "Bebas Neue", body: "Inter" },
  { name: "Magazine", display: "Playfair Display", body: "DM Sans" },
  { name: "Soft", display: "Young Serif", body: "Figtree" },
];

const FALLBACK: Record<FontKind, string> = {
  sans: "ui-sans-serif, system-ui, sans-serif",
  serif: "Georgia, ui-serif, serif",
  mono: "ui-monospace, Menlo, monospace",
  display: "ui-sans-serif, system-ui, sans-serif",
};

/** A CSS font-family value with a fallback of the same kind. */
export function fontStack(name: FontName): string {
  return `"${name}", ${FALLBACK[FONTS[name].kind]}`;
}

/** One Google Fonts stylesheet URL for the given fonts. */
export function googleFontsUrl(names: FontName[]): string {
  const families = [...new Set(names)].map(
    (name) => `family=${name.replace(/ /g, "+")}:wght@${FONTS[name].weights}`,
  );
  return `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap`;
}
