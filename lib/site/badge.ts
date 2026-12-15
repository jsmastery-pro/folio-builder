/**
 * The "Made with Folio" line at the end of free users' published pages, in the
 * page's own colors and font. Added when the page is served, not when it's
 * published, so upgrading to Pro removes it without publishing again.
 */
export const BADGE_HTML =
  '<footer data-folio-badge style="padding:28px 16px 32px;text-align:center;font:12px/1.4 var(--site-font-body);color:var(--site-muted)">' +
  '<a href="/?utm_source=badge" style="color:inherit;text-decoration:none">Made with <b style="font-weight:600;color:var(--site-fg)">Folio</b></a>' +
  "</footer>";

/** Puts the badge right after the page's content. */
export function withBadge(html: string): string {
  const end = html.lastIndexOf("</main>");
  return end < 0 ? html : `${html.slice(0, end + 7)}\n${BADGE_HTML}${html.slice(end + 7)}`;
}
