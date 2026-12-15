"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { safeHref } from "@/lib/site/sanitize";
import type { Site } from "@/lib/site/types";

import type { AnchorRect, Commit, Uploading } from "./canvas";
import { changeSectionHtml, linkFromInput, swapClasses, type Selection } from "./dom";

export type ElementInfo = {
  isText: boolean;
  isLink: boolean;
  /** A photo or a placeholder image. */
  isImage: boolean;
  /** A real photo (not a placeholder), so it can be removed. */
  hasPhoto: boolean;
  href: string;
  bold: boolean;
  italic: boolean;
  align: string;
};

type Props = {
  rect: AnchorRect;
  info: ElementInfo;
  site: Site;
  selection: Selection;
  onEdit: () => void;
  onSelect: (selection: Selection | null) => void;
  onCommit: Commit;
  onToast: (message: string, withUndo?: boolean) => void;
  /** The upload going into this selection, if any. */
  uploading: Uploading | null;
  onPickImage: (file: File) => void;
  onRemoveImage: () => void;
};

/** The image types uploads accept; matches lib/uploads.ts. */
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif";

const WEIGHT = /^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/;
const SLANT = /^(italic|not-italic)$/;
const ALIGN = /^text-(left|center|right|justify|start|end)$/;

/** The floating toolbar above the selection, as in docs/prototype/editor.html. */
export function Toolbar({
  rect,
  info,
  site,
  selection,
  onEdit,
  onSelect,
  onCommit,
  onToast,
  uploading,
  onPickImage,
  onRemoveImage,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [link, setLink] = useState<{ value: string; error: string } | null>(null);

  // Above the selection, or below it when there's no room; kept inside the canvas.
  useLayoutEffect(() => {
    const bar = ref.current;
    const parent = bar?.offsetParent as HTMLElement | null;
    if (!bar || !parent) return;
    const height = bar.offsetHeight;
    const top = rect.top - height - 10 < 8 ? rect.bottom + 10 : rect.top - height - 10;
    const left = Math.max(8, Math.min(rect.left, parent.clientWidth - bar.offsetWidth - 8));
    bar.style.top = `${top}px`;
    bar.style.left = `${left}px`;
  });

  const index = site.sections.findIndex((s) => s.id === selection.sectionId);
  const section = site.sections[index];
  if (!section) return null;
  const isSection = selection.path.length === 0;
  const name = section.name;

  function changeElement(change: (el: Element) => void | "remove", kind: "style" | "link" | "section") {
    const html = changeSectionHtml(section.html, selection.path, change);
    if (html === null) return null;
    return onCommit({ type: "updateSection", id: section.id, html }, { kind });
  }

  function saveLink() {
    if (!link) return;
    const href = safeHref(linkFromInput(link.value));
    if (!href) {
      setLink({ ...link, error: "Use a web address, an email or a #section link." });
      return;
    }
    if (changeElement((el) => el.setAttribute("href", href), "link")) {
      setLink(null);
      onToast("Link saved");
    }
  }

  if (link) {
    return (
      <Bar ref={ref}>
        <span className="px-2 text-xs font-semibold text-lime">Link</span>
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            saveLink();
          }}
        >
          <input
            autoFocus
            aria-label="Link address"
            aria-invalid={Boolean(link.error)}
            aria-describedby={link.error ? "link-error" : undefined}
            value={link.value}
            onChange={(e) => setLink({ value: e.target.value, error: "" })}
            onKeyDown={(e) => {
              if (e.key === "Escape") setLink(null);
            }}
            placeholder="https://… or name@example.com"
            className="h-7 w-64 rounded-[7px] border border-white/13 bg-black/30 px-2 text-[12.5px] text-ed-ink outline-none focus:border-lime/60"
          />
          <Btn type="submit" on>
            Save
          </Btn>
          <Btn onClick={() => setLink(null)}>Cancel</Btn>
        </form>
        {link.error ? (
          <p id="link-error" role="alert" className="absolute top-full left-0 mt-1.5 rounded-lg bg-ed-raised px-2.5 py-1 text-xs text-[#ff9a8a]">
            {link.error}
          </p>
        ) : null}
      </Bar>
    );
  }

  if (isSection) {
    return (
      <Bar ref={ref}>
        <span className="px-2 text-xs font-semibold text-lime">{name}</span>
        <Btn
          title="Move up"
          disabled={index === 0}
          onClick={() => onCommit({ type: "moveSection", id: section.id, toIndex: index - 1 }, { kind: "section" })}
        >
          <ArrowIcon up />
        </Btn>
        <Btn
          title="Move down"
          disabled={index === site.sections.length - 1}
          onClick={() => onCommit({ type: "moveSection", id: section.id, toIndex: index + 1 }, { kind: "section" })}
        >
          <ArrowIcon />
        </Btn>
        <Sep />
        <Btn
          title="Duplicate"
          onClick={() => {
            const copy = `${name.slice(0, 34)} copy`;
            const result = onCommit(
              { type: "insertSection", index: index + 1, section: { name: copy, html: section.html } },
              { kind: "section" },
            );
            const added = result?.site.sections[index + 1];
            if (added) onSelect({ sectionId: added.id, path: [], label: `${copy} section` });
          }}
        >
          <CopyIcon /> Duplicate
        </Btn>
        <Btn
          title="Delete"
          onClick={() => {
            if (onCommit({ type: "removeSection", id: section.id }, { kind: "section" })) {
              onSelect(null);
              onToast(`Deleted ${name}.`, true);
            }
          }}
        >
          <XIcon /> Delete
        </Btn>
        <Btn
          title="Hide section"
          onClick={() => {
            if (onCommit({ type: "setSectionHidden", id: section.id, hidden: true }, { kind: "section" })) {
              onSelect(null);
              onToast(`${name} is hidden. Show it again from the Sections tab.`);
            }
          }}
        >
          <EyeOffIcon />
        </Btn>
      </Bar>
    );
  }

  if (info.isImage) {
    return (
      <Bar ref={ref}>
        <span className="px-2 text-xs font-semibold text-lime">{selection.label}</span>
        {uploading ? (
          <span role="status" className="inline-flex h-7 items-center gap-1.5 px-2 text-[#cfe0d3]">
            <SpinnerIcon /> Uploading… {uploading.percent}%
          </span>
        ) : (
          <>
            <label
              title={info.hasPhoto ? "Replace the image" : "Upload an image"}
              className="inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-[7px] px-2 text-[#cfe0d3] transition-colors hover:bg-white/8 hover:text-white has-focus-visible:outline-2 has-focus-visible:outline-lime"
            >
              <ImageIcon /> {info.hasPhoto ? "Replace" : "Upload"}
              <input
                type="file"
                accept={IMAGE_ACCEPT}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) onPickImage(file);
                }}
              />
            </label>
            {info.hasPhoto ? (
              <Btn title="Remove the image" onClick={onRemoveImage}>
                Remove
              </Btn>
            ) : null}
          </>
        )}
        <Sep />
        <Btn
          title="Select the whole section"
          onClick={() => onSelect({ sectionId: section.id, path: [], label: `${name} section` })}
        >
          Section
        </Btn>
      </Bar>
    );
  }

  const last = selection.path[selection.path.length - 1];
  return (
    <Bar ref={ref}>
      <span className="px-2 text-xs font-semibold text-lime">{selection.label}</span>
      {info.isText ? (
        <>
          <Btn
            title="Bold"
            on={info.bold}
            onClick={() => changeElement((el) => swapClasses(el, WEIGHT, info.bold ? "font-normal" : "font-bold"), "style")}
          >
            <b>B</b>
          </Btn>
          <Btn
            title="Italic"
            on={info.italic}
            onClick={() => changeElement((el) => swapClasses(el, SLANT, info.italic ? "not-italic" : "italic"), "style")}
          >
            <i className="font-serif">I</i>
          </Btn>
          <Sep />
          {(["left", "center", "right"] as const).map((align) => (
            <Btn
              key={align}
              title={`Align ${align}`}
              on={info.align === align || (align === "left" && info.align === "start")}
              onClick={() => changeElement((el) => swapClasses(el, ALIGN, `text-${align}`), "style")}
            >
              <AlignIcon align={align} />
            </Btn>
          ))}
          <Sep />
          <Btn title="Edit text (Enter)" onClick={onEdit}>
            <PencilIcon /> Edit
          </Btn>
        </>
      ) : null}
      {info.isLink ? (
        <Btn title="Edit link" onClick={() => setLink({ value: info.href, error: "" })}>
          <LinkIcon /> Link
        </Btn>
      ) : null}
      <Btn
        title="Duplicate"
        onClick={() => {
          if (changeElement((el) => el.after(el.cloneNode(true)), "section")) {
            onSelect({ ...selection, path: [...selection.path.slice(0, -1), last + 1] });
          }
        }}
      >
        <CopyIcon />
      </Btn>
      <Btn
        title="Hide"
        onClick={() => {
          if (changeElement((el) => el.setAttribute("hidden", ""), "section")) {
            onSelect(null);
            onToast("Hidden. Show it again from the Sections tab.");
          }
        }}
      >
        <EyeOffIcon />
      </Btn>
      <Btn
        title="Delete"
        onClick={() => {
          if (changeElement(() => "remove", "section")) {
            onSelect(null);
            onToast(`Deleted the ${selection.label.toLowerCase()}.`, true);
          }
        }}
      >
        <XIcon />
      </Btn>
      <Sep />
      <Btn
        title="Select the whole section"
        onClick={() => onSelect({ sectionId: section.id, path: [], label: `${name} section` })}
      >
        Section
      </Btn>
    </Bar>
  );
}

function Bar({ ref, children }: { ref: React.Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label="Edit the selection"
      className="absolute z-10 flex items-center gap-0.5 rounded-xl border border-white/13 bg-ed-raised p-1 whitespace-nowrap text-[12.5px] shadow-[0_16px_40px_-12px_rgb(0_0_0/0.8)]"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {children}
    </div>
  );
}

function Btn({
  children,
  title,
  on,
  disabled,
  type = "button",
  onClick,
}: {
  children: ReactNode;
  title?: string;
  on?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      title={title}
      aria-label={title}
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-[7px] px-2 transition-colors disabled:cursor-default disabled:opacity-30 ${
        on ? "bg-lime/16 text-lime" : "text-[#cfe0d3] hover:bg-white/8 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function Sep() {
  return <span className="mx-1 h-5 w-px bg-white/13" aria-hidden="true" />;
}

const icon = "size-[15px]";
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function ArrowIcon({ up }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={icon} {...stroke} aria-hidden="true">
      <path d={up ? "M12 19V5M5 12l7-7 7 7" : "M12 5v14M5 12l7 7 7-7"} />
    </svg>
  );
}
function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" className={icon} {...stroke} aria-hidden="true">
      <rect x="8" y="8" width="13" height="13" rx="2" />
      <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
    </svg>
  );
}
function XIcon() {
  return (
    <svg viewBox="0 0 24 24" className={icon} {...stroke} aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" className={icon} {...stroke} aria-hidden="true">
      <path d="M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-2.9 3.7M6.1 6.1C3.8 7.6 2.5 12 2.5 12s3.5 7 9.5 7a9.6 9.6 0 0 0 4.4-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}
function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" className={icon} {...stroke} aria-hidden="true">
      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
    </svg>
  );
}
function LinkIcon() {
  return (
    <svg viewBox="0 0 24 24" className={icon} {...stroke} aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
    </svg>
  );
}
function ImageIcon() {
  return (
    <svg viewBox="0 0 24 24" className={icon} {...stroke} aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
    </svg>
  );
}
function SpinnerIcon() {
  return (
    <svg viewBox="0 0 24 24" className={`${icon} animate-spin motion-reduce:animate-none`} {...stroke} aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-6.2-8.6" />
    </svg>
  );
}
function AlignIcon({ align }: { align: "left" | "center" | "right" }) {
  const lines = { left: "M4 6h16M4 12h10M4 18h13", center: "M4 6h16M7 12h10M5.5 18h13", right: "M4 6h16M10 12h10M7 18h13" };
  return (
    <svg viewBox="0 0 24 24" className={icon} {...stroke} aria-hidden="true">
      <path d={lines[align]} />
    </svg>
  );
}
