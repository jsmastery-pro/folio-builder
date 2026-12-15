import "server-only";

import { compile } from "@tailwindcss/node";

import { classNamesIn } from "./classes";
import { UNSAFE_CLASS } from "./sanitize";
import type { Site } from "./types";

export { classNamesIn };

/**
 * CSS for the Tailwind classes inside a site's saved HTML.
 *
 * Tailwind only scans source files when the app builds, so classes that live in
 * saved HTML would get no CSS. Instead, each render compiles CSS for exactly the
 * classes the site uses, with Tailwind's own compiler. The site theme below maps
 * classes like `bg-accent`, `text-fg`, `font-display` and `rounded-xl` to the
 * theme's CSS variables, which the renderer sets from `site.theme`.
 */
const SITE_TAILWIND = `
@import "tailwindcss/theme.css" layer(theme);
@import "tailwindcss/preflight.css" layer(base);
@import "tailwindcss/utilities.css" layer(utilities);

@theme inline {
  --color-accent: var(--site-accent);
  --color-on-accent: var(--site-on-accent);
  --color-bg: var(--site-bg);
  --color-surface: var(--site-surface);
  --color-fg: var(--site-fg);
  --color-muted: var(--site-muted);
  --color-line: var(--site-line);
  --font-display: var(--site-font-display);
  --font-body: var(--site-font-body);
  --font-sans: var(--site-font-body);
  /* Corners (sharp, soft, round) scale every radius except rounded-full. */
  --radius-xs: calc(0.125rem * var(--site-corner));
  --radius-sm: calc(0.25rem * var(--site-corner));
  --radius-md: calc(0.375rem * var(--site-corner));
  --radius-lg: calc(0.5rem * var(--site-corner));
  --radius-xl: calc(0.75rem * var(--site-corner));
  --radius-2xl: calc(1rem * var(--site-corner));
  --radius-3xl: calc(1.5rem * var(--site-corner));
  --radius-4xl: calc(2rem * var(--site-corner));
}
`;

const cache = new Map<string, string>();
const CACHE_SIZE = 200;

export function buildSiteCss(site: Site): Promise<string> {
  return buildCssForClasses(classNamesIn(site));
}

/** CSS for a list of class names. Unsafe or overlong names are skipped. */
export async function buildCssForClasses(names: string[]): Promise<string> {
  const classNames = [...new Set(names)]
    .filter((name) => name.length <= 100 && !UNSAFE_CLASS.test(name))
    .sort()
    .slice(0, 4000);
  const key = classNames.join(" ");
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  // A fresh compiler each time: build() keeps every class it has seen before.
  const compiler = await compile(SITE_TAILWIND, { base: process.cwd(), onDependency: () => {} });
  // Second guard after sanitize(): no declaration may load anything from outside.
  const css = compiler.build(classNames).replace(/[^{};]*url\([^)]*\)[^{};]*;?/gi, "");

  if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value!);
  cache.set(key, css);
  return css;
}
