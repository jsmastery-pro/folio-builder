import type { Theme } from "./types";

/** Accent swatches in the Look tab, from docs/prototype/editor.html. */
export const ACCENTS = [
  { name: "Tomato", hex: "#f2542d" },
  { name: "Cobalt", hex: "#3047f0" },
  { name: "Jade", hex: "#0e9f6e" },
  { name: "Violet", hex: "#7b61ff" },
  { name: "Amber", hex: "#e8a317" },
  { name: "Rose", hex: "#e5487d" },
] as const;

type Palette = Omit<Theme["colors"], "accent">;

/** Light and dark mode swap these colors; the accent stays. */
export const PALETTES: Record<Theme["mode"], Palette> = {
  light: { bg: "#fbfaf7", surface: "#ffffff", fg: "#141412", muted: "#6e6c66", line: "#e6e3dc" },
  dark: { bg: "#0c0c0d", surface: "#18181a", fg: "#f4f3ef", muted: "#9a9893", line: "#2a2a2d" },
};
