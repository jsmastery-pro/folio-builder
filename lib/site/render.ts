import { fontStack, googleFontsUrl } from "./fonts";
import { defaultImageHosts } from "./sanitize";
import type { Site, Theme } from "./types";

/**
 * Renders a site as a complete HTML document: no React and no app JavaScript, so
 * published pages can be served as-is and the editor can show the same document
 * in an iframe (which makes the phone preview's breakpoints real).
 *
 * Section HTML must already be clean: it comes from the site functions or
 * `parseSite()`, which both run `sanitize()`.
 */

const CORNER_SCALE: Record<Theme["corners"], number> = { sharp: 0, soft: 1, round: 1.7 };

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Black or white text, whichever reads better on the accent color. */
export function onAccent(hex: string): string {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.32 ? "#111111" : "#ffffff";
}

/** The theme as CSS variables, which the site's Tailwind theme reads (see css.ts). */
export function themeCss(theme: Theme): string {
  const { colors, fonts } = theme;
  return `:root{color-scheme:${theme.mode};--site-accent:${colors.accent};--site-on-accent:${onAccent(colors.accent)};--site-bg:${colors.bg};--site-surface:${colors.surface};--site-fg:${colors.fg};--site-muted:${colors.muted};--site-line:${colors.line};--site-font-display:${fontStack(fonts.display)};--site-font-body:${fontStack(fonts.body)};--site-corner:${CORNER_SCALE[theme.corners]}}`;
}

const BASE_CSS =
  "html{scroll-behavior:smooth}body{background:var(--site-bg);color:var(--site-fg);font-family:var(--site-font-body);-webkit-font-smoothing:antialiased}h1,h2,h3,h4{font-family:var(--site-font-display);overflow-wrap:anywhere}a{color:inherit}img{max-width:100%;height:auto}@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}";

/** Turns a section name into a link anchor: "My projects" → "my-projects". */
export function sectionAnchor(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return /^[a-z]/.test(slug) ? slug : `section-${slug || "x"}`;
}

/**
 * The page's Content-Security-Policy: styles inline plus Google Fonts, images only
 * from allowed hosts, and no script except the view counter (by its hash), which
 * may only talk to our own server.
 */
function contentSecurityPolicy(imageHosts: string[], script?: InlineScript): string {
  const images = imageHosts.length ? imageHosts.map((host) => `https://${host}`).join(" ") : "'none'";
  return [
    "default-src 'none'",
    ...(script ? [`script-src '${script.hash}'`, "connect-src 'self'"] : []),
    "style-src 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    `img-src ${images}`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
}

/** A script inlined in the page, allowed by its CSP hash (`sha256-…`). */
export type InlineScript = { code: string; hash: string };

export type RenderOptions = {
  /** CSS for the classes the site uses, from `buildSiteCss()`. */
  css: string;
  imageHosts?: string[];
  /** Published pages only: the view counter, and the site id it reports. */
  viewCounter?: { script: InlineScript; siteId: string };
};

/** The visible sections, each wrapped with its anchor and section id. */
export function renderSections(site: Site): string {
  const used = new Set<string>();
  return site.sections
    .filter((section) => !section.hidden)
    .map((section) => {
      let anchor = sectionAnchor(section.name);
      for (let n = 2; used.has(anchor); n++) anchor = `${sectionAnchor(section.name)}-${n}`;
      used.add(anchor);
      return `<div id="${anchor}" data-section="${escapeHtml(section.id)}">${section.html}</div>`;
    })
    .join("");
}

/** Keeps CSS from closing its <style> tag early. */
export function styleText(css: string): string {
  return css.replace(/<\/style/gi, "<\\/style");
}

/** The Google Fonts stylesheet for the theme's two fonts. */
export function themeFontsUrl(theme: Theme): string {
  return googleFontsUrl([theme.fonts.display, theme.fonts.body]);
}

/**
 * The document's parts carry ids (folio-fonts, folio-theme, folio-css, folio-main),
 * so the editor can update them in place without reloading the page.
 */
export function renderSiteDocument(site: Site, { css, imageHosts, viewCounter }: RenderOptions): string {
  const { page, theme } = site;
  const title = page.shareTitle || page.name;
  const description = page.shareDescription;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(imageHosts ?? defaultImageHosts(), viewCounter?.script)}">
${viewCounter ? `<meta name="folio-site" content="${escapeHtml(viewCounter.siteId)}">` : ""}
<title>${escapeHtml(title)}</title>
${description ? `<meta name="description" content="${escapeHtml(description)}">` : ""}
<meta property="og:title" content="${escapeHtml(title)}">
${description ? `<meta property="og:description" content="${escapeHtml(description)}">` : ""}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link id="folio-fonts" rel="stylesheet" href="${escapeHtml(themeFontsUrl(theme))}">
<style id="folio-theme">${themeCss(theme)}</style>
<style id="folio-css">${styleText(css)}</style>
<style>@layer base{${BASE_CSS}}</style>
</head>
<body>
<main id="folio-main">
${renderSections(site)}
</main>
${viewCounter ? `<script>${viewCounter.script.code}</script>` : ""}
</body>
</html>
`;
}
