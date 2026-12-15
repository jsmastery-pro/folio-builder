"use client";

import type { Site } from "@/lib/site/types";

import type { Commit } from "./canvas";
import { changeSectionHtml, hiddenElements, type Selection } from "./dom";

type Props = {
  site: Site;
  onCommit: Commit;
  onSelect: (selection: Selection | null) => void;
  onToast: (message: string, withUndo?: boolean) => void;
};

const rowButton =
  "h-7 min-w-7 rounded-[7px] border border-white/13 bg-white/3 px-2 text-xs text-ed-ink hover:border-lime/45 disabled:cursor-default disabled:opacity-30 disabled:hover:border-white/13";

/** The Sections tab: show, hide, reorder, duplicate and delete sections, and bring back hidden items. */
export function SectionsPanel({ site, onCommit, onSelect, onToast }: Props) {
  const sections = site.sections;
  const hidden = sections.flatMap((section) =>
    hiddenElements(section.html).map((item) => ({ ...item, section })),
  );

  if (!sections.length) {
    return <p className="m-0 px-4 py-3 text-xs text-ed-muted">This page has no sections yet.</p>;
  }

  return (
    <>
      <p className="m-0 px-4 py-3 text-xs text-ed-muted">Show, hide and reorder the parts of your page.</p>
      <ul className="m-0 list-none p-0">
        {sections.map((s, i) => (
          <li key={s.id} className="flex items-center gap-2 border-b border-white/8 px-4 py-[9px]">
            <button
              type="button"
              title={s.hidden ? undefined : "Select on the page"}
              disabled={s.hidden}
              onClick={() => onSelect({ sectionId: s.id, path: [], label: `${s.name} section` })}
              className={`min-w-0 flex-1 truncate text-left font-medium ${s.hidden ? "line-through opacity-45" : "hover:text-lime"}`}
            >
              {s.name}
            </button>
            <button
              type="button"
              className={rowButton}
              aria-label={`${s.hidden ? "Show" : "Hide"} ${s.name}`}
              onClick={() => onCommit({ type: "setSectionHidden", id: s.id, hidden: !s.hidden }, { kind: "section" })}
            >
              {s.hidden ? "Show" : "Hide"}
            </button>
            <button
              type="button"
              className={rowButton}
              disabled={i === 0}
              aria-label={`Move ${s.name} up`}
              onClick={() => onCommit({ type: "moveSection", id: s.id, toIndex: i - 1 }, { kind: "section" })}
            >
              ↑
            </button>
            <button
              type="button"
              className={rowButton}
              disabled={i === sections.length - 1}
              aria-label={`Move ${s.name} down`}
              onClick={() => onCommit({ type: "moveSection", id: s.id, toIndex: i + 1 }, { kind: "section" })}
            >
              ↓
            </button>
            <button
              type="button"
              className={rowButton}
              aria-label={`Duplicate ${s.name}`}
              title="Duplicate"
              onClick={() =>
                onCommit(
                  {
                    type: "insertSection",
                    index: i + 1,
                    section: { name: `${s.name.slice(0, 34)} copy`, html: s.html, hidden: s.hidden },
                  },
                  { kind: "section" },
                )
              }
            >
              ⧉
            </button>
            <button
              type="button"
              className={rowButton}
              aria-label={`Delete ${s.name}`}
              title="Delete"
              onClick={() => {
                if (onCommit({ type: "removeSection", id: s.id }, { kind: "section" })) {
                  onSelect(null);
                  onToast(`Deleted ${s.name}.`, true);
                }
              }}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>

      {hidden.length ? (
        <>
          <p className="m-0 px-4 pt-[18px] pb-3 text-xs text-ed-muted">Hidden items</p>
          <ul className="m-0 list-none p-0">
            {hidden.map(({ section, path, text }) => (
              <li
                key={`${section.id}:${path.join(".")}`}
                className="flex items-center gap-2 border-b border-white/8 px-4 py-[9px]"
              >
                <span className="min-w-0 flex-1 truncate font-medium line-through opacity-45">
                  {text}
                  <span className="sr-only"> in {section.name}</span>
                </span>
                <span className="max-w-[90px] truncate text-[11.5px] text-ed-muted" aria-hidden="true">
                  {section.name}
                </span>
                <button
                  type="button"
                  className={rowButton}
                  aria-label={`Show ${text}`}
                  onClick={() => {
                    const html = changeSectionHtml(section.html, path, (el) => el.removeAttribute("hidden"));
                    if (html !== null) onCommit({ type: "updateSection", id: section.id, html }, { kind: "section" });
                  }}
                >
                  Show
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}
