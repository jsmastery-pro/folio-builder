/**
 * Helpers for the page inside the editor's iframe. An element is addressed by its
 * section id and a path of child-element indexes from the section's wrapper, so a
 * selection survives re-rendering the section from saved HTML.
 */

export type Selection = {
  sectionId: string;
  /** Child-element indexes from the section wrapper; empty for the whole section. */
  path: number[];
  /** What it is, for the toolbar and the Agent panel: "Heading", "Link", "Intro section". */
  label: string;
};

/** A drawn stand-in image (lib/site/placeholders.ts), waiting for a real photo. */
export const PLACEHOLDER_IMAGE = 'svg[aria-label="Placeholder image"]';

/** Elements that hold a block of text the user edits as one piece. */
const TEXT_BLOCKS = "h1,h2,h3,h4,h5,h6,p,li,dt,dd,blockquote,figcaption,td,th";

const LABELS: Record<string, string> = {
  h1: "Heading", h2: "Heading", h3: "Heading", h4: "Heading", h5: "Heading", h6: "Heading",
  p: "Text", span: "Text", small: "Text", strong: "Text", em: "Text", b: "Text", i: "Text",
  li: "List item", dt: "Label", dd: "Text", blockquote: "Quote", figcaption: "Caption",
  td: "Cell", th: "Cell", a: "Link", img: "Image", svg: "Icon", time: "Date",
};

export function sectionWrapper(doc: Document, sectionId: string): HTMLElement | null {
  return doc.querySelector<HTMLElement>(`[data-section="${CSS.escape(sectionId)}"]`);
}

export function elementAt(root: ParentNode, path: number[]): Element | null {
  // Not `instanceof Element`: nodes from the iframe come from another window.
  let node: Element | null = root.nodeType === Node.ELEMENT_NODE ? (root as Element) : null;
  let parent: ParentNode = root;
  for (const index of path) {
    node = parent.children[index] ?? null;
    if (!node) return null;
    parent = node;
  }
  return node;
}

export function pathOf(wrapper: Element, element: Element): number[] {
  const path: number[] = [];
  let node: Element | null = element;
  while (node && node !== wrapper) {
    const parent: Element | null = node.parentElement;
    if (!parent) return [];
    path.unshift(Array.prototype.indexOf.call(parent.children, node));
    node = parent;
  }
  return path;
}

/** An HTML (not SVG) element. Works for nodes from the iframe, unlike `instanceof`. */
export function isHtmlElement(node: Element | null): node is HTMLElement {
  return node?.namespaceURI === "http://www.w3.org/1999/xhtml";
}

/** True when the element has text of its own, not only inside its children. */
export function hasOwnText(element: Element): boolean {
  return Array.from(element.childNodes).some(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
  );
}

export function isTextElement(element: Element): boolean {
  return element.matches(`${TEXT_BLOCKS},a`) || hasOwnText(element);
}

export function labelFor(element: Element, sectionName: string, isSection: boolean): string {
  if (isSection) return `${sectionName} section`;
  if (isImageElement(element)) return /^portrait/i.test(element.getAttribute("alt") ?? "") ? "Photo" : "Image";
  const tag = element.tagName.toLowerCase();
  if (tag === "a" && /\b(rounded-full|bg-)/.test(element.getAttribute("class") ?? "")) return "Button";
  return LABELS[tag] ?? "Element";
}

/**
 * What a click on `target` selects: a link, a block of text, an image, or else the
 * section. Returns null outside any section.
 */
export function selectableFor(target: Element): { wrapper: HTMLElement; element: Element } | null {
  const wrapper = target.closest<HTMLElement>("[data-section]");
  if (!wrapper) return null;
  const within = (el: Element | null) => (el && el !== wrapper && wrapper.contains(el) ? el : null);

  const pick =
    within(target.closest("a")) ??
    within(target.closest(TEXT_BLOCKS)) ??
    within(target.closest("img")) ??
    within(target.closest(PLACEHOLDER_IMAGE)) ??
    (() => {
      for (let el: Element | null = target; el && el !== wrapper; el = el.parentElement) {
        if (hasOwnText(el)) return el;
      }
      return null;
    })();

  return { wrapper, element: pick ?? wrapper };
}

/**
 * What a click or a drop at (x, y) on `target` selects. Like selectableFor, except
 * that a click on empty space over a background photo picks the photo (text on
 * top of it still wins), and with `imageFirst` (drops) any image under the point wins.
 */
export function selectableAt(
  target: Element,
  x: number,
  y: number,
  imageFirst = false,
): { wrapper: HTMLElement; element: Element } | null {
  const hit = selectableFor(target);
  if (!hit || isImageElement(hit.element) || (!imageFirst && hit.element !== hit.wrapper)) return hit;
  const image = target.ownerDocument
    .elementsFromPoint(x, y)
    .find((el) => el !== hit.wrapper && hit.wrapper.contains(el) && isImageElement(el));
  return image ? { wrapper: hit.wrapper, element: image } : hit;
}

/** The section's HTML without anything the editor added. */
export function cleanSectionHtml(wrapper: Element): string {
  const copy = wrapper.cloneNode(true) as Element;
  for (const el of [copy, ...copy.querySelectorAll("*")]) {
    el.removeAttribute("contenteditable");
    el.removeAttribute("spellcheck");
    for (const name of el.getAttributeNames()) if (name.startsWith("data-folio")) el.removeAttribute(name);
  }
  return copy.innerHTML;
}

/**
 * Changes one element of a section's saved HTML and returns the new HTML.
 * Return "remove" from `change` to delete the element.
 */
export function changeSectionHtml(
  html: string,
  path: number[],
  change: (element: Element) => void | "remove",
): string | null {
  const template = document.createElement("template");
  template.innerHTML = html;
  const element = elementAt(template.content, path);
  if (!element) return null;
  if (change(element) === "remove") element.remove();
  return template.innerHTML;
}

/** A photo or a placeholder image: something an upload can go into. */
export function isImageElement(element: Element): boolean {
  return element.tagName.toLowerCase() === "img" || element.matches(PLACEHOLDER_IMAGE);
}

/**
 * Puts an uploaded image in place of a photo or a placeholder. A photo keeps its
 * classes and alt text; a placeholder becomes a photo with the placeholder's
 * classes, so it fills the same box.
 */
export function replaceImage(element: Element, src: string, alt: string): void {
  if (element.tagName.toLowerCase() === "img") {
    element.setAttribute("src", src);
    if (!element.getAttribute("alt")) element.setAttribute("alt", alt);
    return;
  }
  const img = element.ownerDocument.createElement("img");
  img.setAttribute("src", src);
  img.setAttribute("alt", alt);
  const kept = (element.getAttribute("class") ?? "").split(/\s+/).filter((c) => c && c !== "block");
  img.setAttribute("class", [...kept, "object-cover"].join(" "));
  img.setAttribute("loading", "lazy");
  img.setAttribute("decoding", "async");
  element.replaceWith(img);
}

/** Swaps a photo back for a placeholder of the same size (`svg` comes from placeholderInPlaceOf). */
export function replaceWithPlaceholder(element: Element, svg: string): void {
  const template = element.ownerDocument.createElement("template");
  template.innerHTML = svg;
  const next = template.content.firstElementChild;
  if (next) element.replaceWith(next);
}

/** Swaps the classes that match `pattern` for `add` (if given). Ignores responsive variants. */
export function swapClasses(element: Element, pattern: RegExp, add?: string): void {
  const kept = (element.getAttribute("class") ?? "").split(/\s+/).filter((c) => c && !pattern.test(c));
  if (add) kept.push(add);
  if (kept.length) element.setAttribute("class", kept.join(" "));
  else element.removeAttribute("class");
}

/** Hidden elements in a section's HTML, with their paths, for the Sections tab. */
export function hiddenElements(html: string): { path: number[]; text: string }[] {
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = template.content;
  const found: { path: number[]; text: string }[] = [];
  const walk = (parent: ParentNode, path: number[]) => {
    Array.from(parent.children).forEach((child, index) => {
      const here = [...path, index];
      if (child.hasAttribute("hidden")) {
        const text = (child.textContent ?? "").replace(/\s+/g, " ").trim();
        found.push({ path: here, text: text.slice(0, 40) || LABELS[child.tagName.toLowerCase()] || "Element" });
      } else {
        walk(child, here);
      }
    });
  };
  walk(root, []);
  return found;
}

/** Turns what someone types into a link: adds https:// or mailto: when it's missing. */
export function linkFromInput(value: string): string {
  const v = value.trim();
  if (!v) return "";
  if (/^(https?:|mailto:|#)/i.test(v)) return v;
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(v)) return `mailto:${v}`;
  return `https://${v.replace(/^\/+/, "")}`;
}

/** Styles the editor adds inside the page: hover and selection outlines. */
export const EDITOR_CSS = `
[data-section]{cursor:default}
[data-section] a{cursor:pointer}
[data-folio-hover]:not([data-folio-selected]){outline:calc(1.5px / var(--folio-z,1)) solid rgb(71 224 123 / .7);outline-offset:calc(-1px / var(--folio-z,1))}
[data-folio-selected]{outline:calc(2px / var(--folio-z,1)) solid #47e07b;outline-offset:calc(2px / var(--folio-z,1))}
[contenteditable]{outline:calc(2px / var(--folio-z,1)) dashed #47e07b!important;outline-offset:calc(3px / var(--folio-z,1));cursor:text!important}
[data-folio-flash]{animation:folio-flash 1.2s ease-out}
@keyframes folio-flash{from{box-shadow:0 0 0 calc(5px / var(--folio-z,1)) rgb(71 224 123 / .85)}to{box-shadow:0 0 0 calc(5px / var(--folio-z,1)) rgb(71 224 123 / 0)}}
@media (prefers-reduced-motion:reduce){[data-folio-flash]{animation:none}}
`;

/** The HTML of one element of a section, for a chat edit about just that element. */
export function elementHtmlAt(sectionHtml: string, path: number[]): string | null {
  const template = document.createElement("template");
  template.innerHTML = sectionHtml;
  return elementAt(template.content, path)?.outerHTML ?? null;
}

/** The section's HTML with one element replaced by `html` (its first element). */
export function replaceElementAt(sectionHtml: string, path: number[], html: string): string | null {
  const incoming = document.createElement("template");
  incoming.innerHTML = html;
  const replacement = incoming.content.firstElementChild;
  if (!replacement) return null;
  return changeSectionHtml(sectionHtml, path, (element) => element.replaceWith(replacement));
}
