import sanitizeHtml from "sanitize-html";

/**
 * Cleans section HTML before it's saved or shown. It's an allowlist: only the tags,
 * attributes, link schemes, image hosts and style properties below survive, so
 * scripts, event handlers, iframes, objects, embeds, forms and their fields,
 * <style>, <link>, <meta>, <base> and anything not listed are removed.
 *
 * Runs in the browser (editor) and on the server (AI, saving, publishing).
 */

const TEXT_TAGS = [
  "section", "div", "header", "footer", "nav", "main", "article", "aside", "address",
  "h1", "h2", "h3", "h4", "h5", "h6", "p", "span", "a", "br", "hr",
  "strong", "em", "b", "i", "u", "s", "small", "mark", "sup", "sub", "abbr", "cite", "q",
  "code", "pre", "kbd", "time", "blockquote", "figure", "figcaption", "img",
  "ul", "ol", "li", "dl", "dt", "dd",
  "table", "caption", "thead", "tbody", "tfoot", "tr", "th", "td",
];

/** Simple shapes for icons. No <use>, <image>, <foreignObject>, <animate> or <script>. */
const SVG_TAGS = ["svg", "g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon"];

const SVG_PAINT = [
  "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray",
  "fill-rule", "clip-rule", "opacity", "fill-opacity", "stroke-opacity", "transform",
];

/** Tags whose content goes too, not just the tag. */
const DROP_WITH_CONTENT = [
  "script", "style", "textarea", "option", "select", "noscript", "iframe", "object", "embed",
  "template", "title", "xmp", "noembed", "noframes", "math", "head",
];

/** Colors in inline styles must come from the theme. */
const THEME_VAR = /^var\(--site-[a-z0-9-]+\)$/;

const ALLOWED_STYLES = {
  color: [THEME_VAR],
  "background-color": [THEME_VAR],
  "border-color": [THEME_VAR],
  "text-align": [/^(left|right|center|justify|start|end)$/],
  "font-weight": [/^[1-9]00$/],
  opacity: [/^(0(\.\d+)?|1(\.0+)?)$/],
};

/** Class names that would make Tailwind load something from outside (`bg-[url(...)]`). */
export const UNSAFE_CLASS = /url\(|image-set\(|@import|expression\(|\\/i;

/** Attribute values that load or run something. */
const UNSAFE_VALUE = /url\s*\(|javascript\s*:|data\s*:|expression\s*\(/i;

const ID = /^[A-Za-z][\w-]{0,63}$/;

/** Whitespace and control characters, which browsers ignore inside a URL scheme. */
const IGNORED_IN_URL = /[\u0000-\u0020\u007f-\u009f\u00ad\u200b-\u200f\u2028\u2029\ufeff]/g;

const SAFE_HREF = /^(https?:\/\/|mailto:|#)/i;

export type SanitizeOptions = {
  /** Image hosts that `<img src>` may use. Defaults to our Blob store and the stock photo sites. */
  imageHosts?: string[];
};

/**
 * Free-license photo sites whose images pages may link to directly. Templates
 * use their photos (the user's decision on 2026-12-11); plus.unsplash.com is
 * paid, so it isn't here.
 */
export const STOCK_PHOTO_HOSTS = ["images.unsplash.com", "images.pexels.com"];

/** Our Vercel Blob store's public host, such as `abc123.public.blob.vercel-storage.com`; null when not set. */
export function blobHost(): string | null {
  return process.env.NEXT_PUBLIC_BLOB_HOST?.trim().toLowerCase() || null;
}

/**
 * The image hosts pages may use: our Blob store, where uploads go, and the stock
 * photo sites. No other host: an image from anywhere else is removed.
 */
export function defaultImageHosts(): string[] {
  const host = blobHost();
  return host ? [host, ...STOCK_PHOTO_HOSTS] : [...STOCK_PHOTO_HOSTS];
}

/** A link target that's allowed, cleaned up, or null. */
export function safeHref(value: string | undefined): string | null {
  if (!value) return null;
  const compact = value.replace(IGNORED_IN_URL, "");
  if (!SAFE_HREF.test(compact)) return null;
  if (compact.startsWith("#")) return /^#[A-Za-z][\w-]{0,63}$/.test(compact) ? compact : null;
  try {
    new URL(compact);
  } catch {
    return null;
  }
  return compact;
}

function safeImageSrc(value: string | undefined, hosts: string[]): string | null {
  if (!value) return null;
  const compact = value.replace(IGNORED_IN_URL, "");
  try {
    const url = new URL(compact);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return hosts.includes(url.hostname.toLowerCase()) ? url.href : null;
  } catch {
    return null;
  }
}

function cleanClass(value: string): string {
  return value
    .split(/\s+/)
    .filter((token) => token && token.length <= 100 && !UNSAFE_CLASS.test(token))
    .slice(0, 80)
    .join(" ");
}

/**
 * `hidden` is how the editor hides an element. sanitize-html drops it when empty
 * unless it's listed here (an option @types/sanitize-html doesn't know yet).
 */
const EMPTY_ATTRIBUTES = { allowedEmptyAttributes: ["alt", "hidden"] };

export function sanitize(html: string, options: SanitizeOptions = {}): string {
  const imageHosts = (options.imageHosts ?? defaultImageHosts()).map((h) => h.toLowerCase());

  return sanitizeHtml(html, {
    ...EMPTY_ATTRIBUTES,
    allowedTags: [...TEXT_TAGS, ...SVG_TAGS],
    nonTextTags: DROP_WITH_CONTENT,
    disallowedTagsMode: "discard",
    allowedAttributes: {
      "*": ["class", "id", "role", "title", "lang", "dir", "style", "hidden", "aria-*"],
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height", "loading", "decoding"],
      time: ["datetime"],
      ol: ["start", "reversed"],
      th: ["colspan", "rowspan", "scope"],
      td: ["colspan", "rowspan"],
      svg: ["viewbox", "width", "height", "xmlns", "focusable", "preserveaspectratio", ...SVG_PAINT],
      g: SVG_PAINT,
      path: ["d", ...SVG_PAINT],
      circle: ["cx", "cy", "r", ...SVG_PAINT],
      ellipse: ["cx", "cy", "rx", "ry", ...SVG_PAINT],
      rect: ["x", "y", "width", "height", "rx", "ry", ...SVG_PAINT],
      line: ["x1", "y1", "x2", "y2", ...SVG_PAINT],
      polyline: ["points", ...SVG_PAINT],
      polygon: ["points", ...SVG_PAINT],
    },
    allowedStyles: { "*": ALLOWED_STYLES },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["https"] },
    allowedSchemesAppliedToAttributes: ["href", "src"],
    allowProtocolRelative: false,
    allowVulnerableTags: false,
    transformTags: {
      "*": (tagName, attribs) => {
        const out: Record<string, string> = {};
        for (const [name, value] of Object.entries(attribs)) {
          // Non-text attributes (SVG paint, transforms) may not reach outside the page.
          // href and src get their own checks below; alt, title and aria-* are plain text.
          // class is filtered class by class in cleanClass().
          const checkedElsewhere = ["href", "src", "class", "alt", "title"].includes(name);
          const isText = checkedElsewhere || name.startsWith("aria-");
          if (!isText && UNSAFE_VALUE.test(value.replace(IGNORED_IN_URL, ""))) continue;
          if (name === "class") {
            const cleaned = cleanClass(value);
            if (cleaned) out.class = cleaned;
          } else if (name === "id") {
            if (ID.test(value)) out.id = value;
          } else {
            out[name] = value;
          }
        }

        if (tagName === "a") {
          const href = safeHref(out.href);
          if (href) out.href = href;
          else delete out.href;
          if (out.target === "_blank") out.rel = "noopener noreferrer";
          else {
            delete out.target;
            delete out.rel;
          }
        }

        if (tagName === "img") {
          const src = safeImageSrc(out.src, imageHosts);
          if (src) out.src = src;
          else delete out.src;
        }

        return { tagName, attribs: out };
      },
    },
    // An image without an allowed source is removed entirely.
    exclusiveFilter: (frame) => frame.tag === "img" && !frame.attribs.src,
  });
}
