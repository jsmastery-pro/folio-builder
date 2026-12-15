"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";

import type { EditKind } from "@/lib/analytics/events";
import type { SiteChange, SiteResult } from "@/lib/site/functions";
import { placeholderInPlaceOf } from "@/lib/site/placeholders";
import { isPortraitPhoto } from "@/lib/site/templates/photos";
import { renderSections, renderSiteDocument, styleText, themeCss, themeFontsUrl } from "@/lib/site/render";
import type { Site } from "@/lib/site/types";

import {
  changeSectionHtml,
  cleanSectionHtml,
  EDITOR_CSS,
  elementAt,
  isHtmlElement,
  isImageElement,
  isTextElement,
  labelFor,
  pathOf,
  replaceImage,
  replaceWithPlaceholder,
  sectionWrapper,
  selectableAt,
  selectableFor,
  type Selection,
} from "./dom";
import { Toolbar, type ElementInfo } from "./toolbar";

export type Device = "desktop" | "phone";

export type CommitMeta = {
  kind: EditKind;
  /** Changes with the same key in quick succession become one undo step and one event. */
  coalesce?: string;
};

export type Commit = (change: SiteChange, meta: CommitMeta) => SiteResult | null;

/** Uploads an image for this site and returns its URL; throws an error with a message to show. */
export type Upload = (file: File, onProgress: (percent: number) => void) => Promise<string>;

/** An upload in progress, for the toolbar. */
export type Uploading = { sectionId: string; path: number[]; percent: number };

type Props = {
  site: Site;
  css: string;
  device: Device;
  preview: boolean;
  /** Highlights a section that just arrived (from the AI) and scrolls it into view. */
  flash?: { sectionId: string; n: number } | null;
  selection: Selection | null;
  onSelect: (selection: Selection | null) => void;
  onCommit: Commit;
  onUndo: () => void;
  onToast: (message: string, withUndo?: boolean) => void;
  /** Image uploads; left out on pages that aren't saved (the sample and the templates). */
  onUpload?: Upload;
};

const DESKTOP_WIDTH = 1280;
const PHONE = { width: 390, height: 844 };

type Editing = {
  sectionId: string;
  element: HTMLElement;
  before: string;
  elementBefore: string;
  detach: () => void;
};

export type AnchorRect = { top: number; left: number; width: number; height: number; bottom: number };

export function Canvas({ site, css, device, preview, flash, selection, onSelect, onCommit, onUndo, onToast, onUpload }: Props) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const docRef = useRef<Document | null>(null);
  const editingRef = useRef<Editing | null>(null);

  // The page is written once; after that it's updated in place so scrolling survives edits.
  const [initial] = useState(() => ({ document: renderSiteDocument(site, { css }), site, css }));
  const rendered = useRef({ sections: initial.site.sections, theme: initial.site.theme, css: initial.css });

  const [loads, setLoads] = useState(0);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editRequests, setEditRequests] = useState(0);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [anchor, setAnchor] = useState<{ rect: AnchorRect; info: ElementInfo } | null>(null);
  const [uploading, setUploading] = useState<Uploading | null>(null);
  // Uploads finish after later renders; they read the current site and callbacks from here.
  const latest = useRef({ site, onCommit, onToast });
  useLayoutEffect(() => {
    latest.current = { site, onCommit, onToast };
  });

  const scale = device === "desktop" && box.width ? Math.min(1, box.width / DESKTOP_WIDTH) : 1;
  const available = Math.max(320, box.height);
  const frame =
    device === "desktop"
      ? { width: DESKTOP_WIDTH, height: available / scale, outerWidth: DESKTOP_WIDTH * scale, outerHeight: available }
      : {
          width: PHONE.width,
          height: Math.min(PHONE.height, available),
          outerWidth: PHONE.width,
          outerHeight: Math.min(PHONE.height, available),
        };

  // Canvas size, without its padding.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setBox({ width: entry.contentRect.width, height: entry.contentRect.height }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const selectedElement = useEffectEvent((): Element | null => {
    const doc = docRef.current;
    if (!doc || !selection) return null;
    const wrapper = sectionWrapper(doc, selection.sectionId);
    return wrapper && (selection.path.length ? elementAt(wrapper, selection.path) : wrapper);
  });

  // ---- Toolbar placement -------------------------------------------------------

  const measure = useEffectEvent(() => {
    const doc = docRef.current;
    const frameEl = frameRef.current;
    const canvasEl = canvasRef.current;
    const el = selectedElement();
    if (!doc || !frameEl || !canvasEl || !el || preview || editingRef.current) {
      setAnchor(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const viewport = doc.defaultView?.innerHeight ?? 0;
    if (r.bottom < 0 || r.top > viewport) {
      setAnchor(null);
      return;
    }
    const f = frameEl.getBoundingClientRect();
    const c = canvasEl.getBoundingClientRect();
    const style = doc.defaultView?.getComputedStyle(el);
    setAnchor({
      rect: {
        top: f.top - c.top + Math.max(0, r.top) * scale,
        bottom: f.top - c.top + Math.min(viewport, r.bottom) * scale,
        left: f.left - c.left + r.left * scale,
        width: r.width * scale,
        height: r.height * scale,
      },
      info: {
        isText: el !== sectionWrapper(doc, selection!.sectionId) && isTextElement(el),
        isLink: el.tagName === "A",
        isImage: isImageElement(el),
        hasPhoto: el.tagName === "IMG",
        href: el.getAttribute("href") ?? "",
        bold: Number(style?.fontWeight ?? 400) >= 600,
        italic: style?.fontStyle === "italic",
        align: style?.textAlign ?? "left",
      },
    });
  });

  // ---- Marking selection inside the page -----------------------------------------

  const markSelection = useEffectEvent(() => {
    const doc = docRef.current;
    if (!doc) return;
    doc.querySelectorAll("[data-folio-selected]").forEach((el) => el.removeAttribute("data-folio-selected"));
    if (!preview) selectedElement()?.setAttribute("data-folio-selected", "");
    requestAnimationFrame(() => measure());
  });

  // ---- Inline text editing -------------------------------------------------------

  const finishEditing = useEffectEvent((cancel: boolean) => {
    const state = editingRef.current;
    if (!state) return;
    editingRef.current = null;
    state.detach();
    const { element, sectionId, before, elementBefore } = state;
    element.removeAttribute("contenteditable");
    element.removeAttribute("spellcheck");
    setEditing(false);

    if (cancel) {
      element.innerHTML = elementBefore;
    } else {
      const wrapper = sectionWrapper(element.ownerDocument, sectionId);
      const html = wrapper ? cleanSectionHtml(wrapper) : before;
      if (html !== before) onCommit({ type: "updateSection", id: sectionId, html }, { kind: "text" });
    }
    requestAnimationFrame(() => markSelection());
  });

  const startEditing = useEffectEvent((element: Element | null) => {
    const doc = docRef.current;
    if (!doc || !element || preview || editingRef.current || !isHtmlElement(element)) return;
    if (!isTextElement(element)) return;
    const wrapper = element.closest<HTMLElement>("[data-section]");
    if (!wrapper || wrapper === element) return;

    const onKey = (event: KeyboardEvent) => {
      // Keys while editing belong to the text, not to the page's shortcuts
      // (otherwise the Enter that commits would start editing again).
      event.stopPropagation();
      if (event.key === "Enter") {
        event.preventDefault();
        if (!event.shiftKey) element.blur();
      } else if (event.key === "Escape") {
        event.preventDefault();
        finishEditing(true);
      }
    };
    const onBlur = () => finishEditing(false);
    const onPaste = (event: ClipboardEvent) => {
      // Plain text only: pasted formatting and markup never reach the page.
      event.preventDefault();
      const text = event.clipboardData?.getData("text/plain").replace(/\s*\n\s*/g, " ") ?? "";
      doc.execCommand("insertText", false, text);
    };
    element.addEventListener("keydown", onKey);
    element.addEventListener("blur", onBlur);
    element.addEventListener("paste", onPaste);

    editingRef.current = {
      sectionId: wrapper.dataset.section ?? "",
      element,
      before: cleanSectionHtml(wrapper),
      elementBefore: element.innerHTML,
      detach: () => {
        element.removeEventListener("keydown", onKey);
        element.removeEventListener("blur", onBlur);
        element.removeEventListener("paste", onPaste);
      },
    };
    setEditing(true);
    setAnchor(null);
    element.setAttribute("contenteditable", "plaintext-only");
    element.setAttribute("spellcheck", "true");
    element.focus();
    const range = doc.createRange();
    range.selectNodeContents(element);
    const sel = doc.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  });

  // ---- Events inside the page ------------------------------------------------------

  const select = useEffectEvent((target: Element, x: number, y: number) => {
    const hit = selectableAt(target, x, y);
    if (!hit) {
      onSelect(null);
      return;
    }
    const sectionId = hit.wrapper.dataset.section ?? "";
    const isSection = hit.element === hit.wrapper;
    const name = site.sections.find((s) => s.id === sectionId)?.name ?? "Section";
    onSelect({
      sectionId,
      path: isSection ? [] : pathOf(hit.wrapper, hit.element),
      label: labelFor(hit.element, name, isSection),
    });
  });

  // ---- Images ------------------------------------------------------------------------

  /** Uploads a file into the image at sectionId/path, then puts it on the page with updateSection. */
  async function uploadInto(sectionId: string, path: number[], file: File) {
    if (!onUpload) {
      onToast("Uploads work on your own sites. Start one from the home page.");
      return;
    }
    if (uploading) {
      onToast("One upload at a time. Wait for this one to finish.");
      return;
    }
    setUploading({ sectionId, path, percent: 0 });
    try {
      const url = await onUpload(file, (percent) => setUploading((u) => u && { ...u, percent }));
      const { site, onCommit, onToast } = latest.current;
      const section = site.sections.find((s) => s.id === sectionId);
      const alt = file.name.replace(/\.[^.]*$/, "").replace(/[-_]+/g, " ").trim().slice(0, 120) || "Image";
      let found = false;
      const html =
        section &&
        changeSectionHtml(section.html, path, (el) => {
          if (!isImageElement(el)) return;
          found = true;
          replaceImage(el, url, alt);
        });
      if (!html || !found) {
        onToast("The image moved while it uploaded. Select it and try again.");
        return;
      }
      if (onCommit({ type: "updateSection", id: sectionId, html }, { kind: "image" })) onToast("Image added", true);
    } catch (error) {
      latest.current.onToast(
        error instanceof Error && error.name === "UploadError" ? error.message : "The upload didn’t work. Try again.",
      );
    } finally {
      setUploading(null);
    }
  }

  /** Puts a placeholder back in place of a photo. */
  function removeImage(sectionId: string, path: number[]) {
    const section = site.sections.find((s) => s.id === sectionId);
    const html =
      section &&
      changeSectionHtml(section.html, path, (el) => {
        if (el.tagName.toLowerCase() !== "img") return;
        const className = el.getAttribute("class") ?? "";
        // A template portrait, or a round or tall frame, which is where people put headshots.
        const portrait = isPortraitPhoto(el.outerHTML) || /(^|\s)(rounded-full|aspect-square|aspect-\[(3\/4|4\/5|2\/3)\])(?=\s|$)/.test(className);
        replaceWithPlaceholder(el, placeholderInPlaceOf(portrait ? "portrait" : "cover", className));
      });
    if (html && onCommit({ type: "updateSection", id: sectionId, html }, { kind: "image" })) {
      onToast("Image removed", true);
    }
  }

  const onPageDrop = useEffectEvent((event: DragEvent) => {
    const file = event.dataTransfer?.files[0];
    if (!file || preview) return;
    event.preventDefault();
    const target = event.target as Element | null;
    const hit = target && selectableAt(target, event.clientX, event.clientY, true);
    if (!hit || !isImageElement(hit.element)) {
      onToast("Drop the image onto a photo or a placeholder image.");
      return;
    }
    const sectionId = hit.wrapper.dataset.section ?? "";
    const path = pathOf(hit.wrapper, hit.element);
    const name = site.sections.find((s) => s.id === sectionId)?.name ?? "Section";
    onSelect({ sectionId, path, label: labelFor(hit.element, name, false) });
    void uploadInto(sectionId, path, file);
  });

  const onPageClick = useEffectEvent((event: MouseEvent) => {
    const target = event.target as Element | null;
    if (!target) return;
    const link = target.closest("a");
    if (link) {
      event.preventDefault();
      // In preview, in-page links still scroll.
      const href = link.getAttribute("href") ?? "";
      if (preview && href.startsWith("#")) {
        docRef.current?.getElementById(href.slice(1))?.scrollIntoView({ behavior: "smooth" });
      }
    }
    if (preview) return;
    if (editingRef.current?.element.contains(target)) return;
    select(target, event.clientX, event.clientY);
  });

  const onPageDoubleClick = useEffectEvent((event: MouseEvent) => {
    if (preview) return;
    const target = event.target as Element | null;
    const hit = target && selectableFor(target);
    if (hit && hit.element !== hit.wrapper) startEditing(hit.element);
  });

  const onPageKey = useEffectEvent((event: KeyboardEvent) => {
    if (editingRef.current) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z" && !event.shiftKey) {
      event.preventDefault();
      onUndo();
    } else if (event.key === "Escape") {
      onSelect(null);
    } else if (event.key === "Enter" && selection) {
      startEditing(selectedElement());
    }
  });

  const onPageHover = useEffectEvent((event: MouseEvent) => {
    const doc = docRef.current;
    if (!doc) return;
    const target = event.target as Element | null;
    const hit = !preview && target ? selectableAt(target, event.clientX, event.clientY) : null;
    doc.querySelectorAll("[data-folio-hover]").forEach((el) => {
      if (el !== hit?.element) el.removeAttribute("data-folio-hover");
    });
    hit?.element.setAttribute("data-folio-hover", "");
  });

  // ---- Wiring up the page ------------------------------------------------------------

  const attach = useEffectEvent(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc || doc === docRef.current || !doc.getElementById("folio-main")) return;
    docRef.current = doc;
    const style = doc.createElement("style");
    style.id = "folio-editor";
    style.textContent = EDITOR_CSS;
    doc.head.append(style);
    doc.documentElement.style.setProperty("--folio-z", String(scale));
    doc.addEventListener("click", (e) => onPageClick(e));
    doc.addEventListener("dblclick", (e) => onPageDoubleClick(e));
    doc.addEventListener("keydown", (e) => onPageKey(e));
    doc.addEventListener("mouseover", (e) => onPageHover(e));
    doc.addEventListener("dragover", (e) => {
      if (!preview && e.dataTransfer?.types.includes("Files")) e.preventDefault();
    });
    doc.addEventListener("drop", (e) => onPageDrop(e));
    doc.documentElement.addEventListener("mouseleave", () =>
      doc.querySelectorAll("[data-folio-hover]").forEach((el) => el.removeAttribute("data-folio-hover")),
    );
    doc.defaultView?.addEventListener("scroll", () => measure(), { passive: true });
    doc.defaultView?.addEventListener("resize", () => measure());
    setReady(true);
  });

  // Wire up the page as soon as its HTML is parsed, without waiting for its photos to
  // load (the load event does), so clicks work straight away on a slow connection.
  // The iframe can also finish loading before React hydrates, so check right away.
  useEffect(() => {
    const tryAttach = () => {
      const doc = frameRef.current?.contentDocument;
      if (doc && doc.readyState !== "loading") attach();
      return Boolean(doc && doc === docRef.current);
    };
    if (tryAttach()) return;
    const timer = window.setInterval(() => {
      if (tryAttach()) window.clearInterval(timer);
    }, 50);
    const stop = window.setTimeout(() => window.clearInterval(timer), 15000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [loads]);

  // Keep the page in step with the site.
  useLayoutEffect(() => {
    const doc = docRef.current;
    if (!ready || !doc || editingRef.current) return;
    const last = rendered.current;
    if (last.theme !== site.theme) {
      const fonts = doc.getElementById("folio-fonts");
      const url = themeFontsUrl(site.theme);
      if (fonts && fonts.getAttribute("href") !== url) fonts.setAttribute("href", url);
      const theme = doc.getElementById("folio-theme");
      if (theme) theme.textContent = themeCss(site.theme);
    }
    if (last.css !== css) {
      const style = doc.getElementById("folio-css");
      if (style) style.textContent = styleText(css);
    }
    if (last.sections !== site.sections) {
      const main = doc.getElementById("folio-main");
      if (main) main.innerHTML = renderSections(site);
    }
    rendered.current = { sections: site.sections, theme: site.theme, css };
    markSelection();
  }, [ready, site, css]);

  useEffect(() => {
    markSelection();
  }, [selection, preview]);

  useEffect(() => {
    docRef.current?.documentElement.style.setProperty("--folio-z", String(scale));
    const frameId = requestAnimationFrame(() => measure());
    return () => cancelAnimationFrame(frameId);
  }, [scale, device, box]);

  // Switching to preview commits any text being edited.
  useEffect(() => {
    if (preview) finishEditing(false);
  }, [preview]);

  // A new section from the AI: flash it and bring it into view.
  useEffect(() => {
    const doc = docRef.current;
    if (!ready || !doc || !flash) return;
    const wrapper = sectionWrapper(doc, flash.sectionId);
    if (!wrapper) return;
    wrapper.setAttribute("data-folio-flash", "");
    wrapper.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const timer = setTimeout(() => wrapper.removeAttribute("data-folio-flash"), 1300);
    return () => clearTimeout(timer);
  }, [ready, flash]);

  // The toolbar's Edit button.
  useEffect(() => {
    if (!editRequests) return;
    const frameId = requestAnimationFrame(() => startEditing(selectedElement()));
    return () => cancelAnimationFrame(frameId);
  }, [editRequests]);

  return (
    <div
      ref={canvasRef}
      className="relative flex min-h-0 min-w-0 items-start justify-center overflow-hidden bg-[radial-gradient(90%_55%_at_50%_118%,rgb(71_224_123/0.36)_0%,rgb(30_120_60/0.16)_35%,transparent_62%),linear-gradient(180deg,#030d07_0%,#061a0d_100%)] p-7 max-[700px]:p-3"
      onClick={(e) => {
        if (e.target === e.currentTarget) onSelect(null);
      }}
    >
      <div
        className={`relative flex-none overflow-hidden bg-white shadow-[0_0_0_1px_rgb(255_255_255/0.08),0_30px_70px_-30px_rgb(0_0_0/0.85),0_0_90px_-30px_rgb(71_224_123/0.45)] ${
          device === "phone" ? "rounded-[30px] border-[6px] border-[#18261d]" : "rounded-[10px]"
        }`}
        style={{ width: frame.outerWidth + (device === "phone" ? 12 : 0), height: frame.outerHeight }}
      >
        <iframe
          ref={frameRef}
          title={`${site.page.name}, ${device} preview`}
          srcDoc={initial.document}
          onLoad={() => setLoads((n) => n + 1)}
          className="block origin-top-left border-0"
          style={{
            width: frame.width,
            height: frame.height - (device === "phone" ? 12 : 0),
            transform: scale === 1 ? undefined : `scale(${scale})`,
          }}
        />
      </div>

      {anchor && selection && !editing && !preview ? (
        <Toolbar
          rect={anchor.rect}
          info={anchor.info}
          site={site}
          selection={selection}
          onEdit={() => setEditRequests((n) => n + 1)}
          onSelect={onSelect}
          onCommit={onCommit}
          onToast={onToast}
          uploading={uploading && uploading.sectionId === selection.sectionId && uploading.path.join() === selection.path.join() ? uploading : null}
          onPickImage={(file) => void uploadInto(selection.sectionId, selection.path, file)}
          onRemoveImage={() => removeImage(selection.sectionId, selection.path)}
        />
      ) : null}
    </div>
  );
}
