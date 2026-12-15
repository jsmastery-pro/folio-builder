"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { captureError, track } from "@/lib/analytics/client";
import { cssForClasses } from "@/lib/site/actions";
import { classNamesIn } from "@/lib/site/classes";
import { applyChange, changesBetween, SiteError, type SiteChange } from "@/lib/site/functions";
import type { Site } from "@/lib/site/types";
import type { TemplateId } from "@/lib/site/templates/catalog";
import { createSiteAction } from "@/lib/site-actions";
import { readWaitingPrompt } from "@/lib/waiting-prompt";

import { AgentPanel } from "./agent-panel";
import { Canvas, type Commit, type Device } from "./canvas";
import { replaceElementAt, type Selection } from "./dom";
import { LookPanel } from "./look-panel";
import { useBilling } from "@/components/billing/billing";

import { publish, PublishDialog, type LiveState, type PublishMode } from "./publish";
import { SectionsPanel } from "./sections-panel";
import { Toast, type ToastState } from "./toast";
import { uploadImage } from "./upload-image";
import { useAgent } from "./use-agent";
import { useAutosave, type ChangeKind, type SaveStatus } from "./use-autosave";

type Props = {
  siteId: string;
  initialSite: Site;
  initialCss: string;
  /** Shown under the site name, e.g. "Sample · changes aren't saved yet". */
  status: string;
  /** "build": write a first draft from the waiting prompt as soon as the editor opens. */
  start?: "build";
  /** With start "build": the template on the page, which the AI rewrites instead of starting blank. */
  template?: TemplateId;
  /** A site from the database: it autosaves, and its versions are the undo history after a reload. */
  saved?: { revision: number; versions: SavedVersionData[] };
  /** A saved site's publish state. */
  published?: LiveState;
};

/** A saved version as the page passes it in: an earlier state of the site, newest first. */
export type SavedVersionData = { id: string; site: Site; createdAt: string };

/**
 * One undo step: the changes that reverse it, in order. `card` ties it to a chat
 * change card. After a reload, a step goes back to a saved version (`restore`)
 * instead; its changes are worked out when it's used.
 */
type HistoryEntry = {
  undo: SiteChange[];
  label: string;
  coalesce?: string;
  at: number;
  card?: number;
  restore?: { site: Site; versionId: string };
};

const HISTORY_LIMIT = 100;
/** Changes with the same coalesce key closer together than this are one undo step. */
const COALESCE_MS = 1500;

const NARROW = "(max-width: 1100px)";

function useNarrow(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(NARROW);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

/** A new draft's id when it couldn't be saved: the AI still builds it, unsaved. */
function newDraftId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => (b % 36).toString(36)).join("");
}

/** The undo history after a reload: one step back to each saved version, oldest first. */
function historyFromVersions(site: Site, versions: SavedVersionData[]): HistoryEntry[] {
  const entries: HistoryEntry[] = [];
  let newer = JSON.stringify(site);
  for (const version of versions) {
    const json = JSON.stringify(version.site);
    // A version that's the same as the page after it would be an undo that does nothing.
    if (json === newer) continue;
    entries.unshift({
      undo: [],
      label: `Your changes saved ${savedAt(version.createdAt)}`,
      at: 0,
      restore: { site: version.site, versionId: version.id },
    });
    newer = json;
  }
  return entries;
}

function savedAt(iso: string): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return date.toDateString() === new Date().toDateString()
    ? `at ${time}`
    : `on ${date.toLocaleDateString(undefined, { day: "numeric", month: "short" })} at ${time}`;
}

const SAVE_TEXT: Record<Exclude<SaveStatus, "off">, string> = {
  saved: "all changes saved",
  pending: "saving…",
  saving: "saving…",
  error: "Couldn’t save · trying again",
  conflict: "Changed in another tab · reload to keep editing",
  gone: "This site was deleted",
};

const NOT_LIVE: LiveState = { slug: null, site: null, at: null };

export function Editor({ siteId: givenSiteId, initialSite, initialCss, status, start, template, saved, published }: Props) {
  const router = useRouter();
  // A new draft gets its id when the build starts, never during server rendering.
  const siteIdRef = useRef(givenSiteId);
  const [site, setSite] = useState(initialSite);
  const [css, setCss] = useState(initialCss);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [preview, setPreview] = useState(false);
  const [tab, setTab] = useState<"look" | "sections">("look");
  const [panelOpen, setPanelOpen] = useState(true);
  const [drawer, setDrawer] = useState<"agent" | "panel" | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [undoCount, setUndoCount] = useState(() => (saved ? historyFromVersions(initialSite, saved.versions).length : 0));
  const [flash, setFlash] = useState<{ sectionId: string; n: number } | null>(null);
  const [live, setLive] = useState<LiveState>(published ?? NOT_LIVE);
  const [publishMode, setPublishMode] = useState<PublishMode | null>(null);
  const [publishing, setPublishing] = useState(false);
  // The draft has changes that aren't live yet.
  const unpublished = useMemo(
    () => Boolean(live.site && JSON.stringify(live.site) !== JSON.stringify(site)),
    [live.site, site],
  );

  const narrow = useNarrow();
  const siteRef = useRef(site);
  const history = useRef<HistoryEntry[]>(saved ? historyFromVersions(initialSite, saved.versions) : []);
  // Set once the autosave hook exists below; the change handlers above it call it.
  const markChange = useRef<(kind: ChangeKind) => void>(() => {});
  const cssClasses = useRef(new Set(classNamesIn(initialSite)));

  const showToast = useCallback((message: string, withUndo = false) => {
    setToast({ message, withUndo, id: Date.now() });
  }, []);

  // ---- The agent -----------------------------------------------------------------

  /** A change from the AI: applied like any other, but never counted as a hand edit. Returns its undo. */
  const applyRemote = useCallback((change: SiteChange, nextCss?: string): SiteChange | null => {
    try {
      const result = applyChange(siteRef.current, change);
      siteRef.current = result.site;
      setSite(result.site);
      markChange.current("ai");
      if (nextCss !== undefined) {
        cssClasses.current = new Set(classNamesIn(result.site));
        setCss(nextCss);
      }
      if (change.type === "insertSection") {
        const added = change.section.id ?? result.site.sections[change.index ?? result.site.sections.length - 1]?.id;
        if (added) setFlash({ sectionId: added, n: Date.now() });
      }
      return result.undo;
    } catch (error) {
      captureError(error, { where: "editor_ai_change", change: change.type });
      return null;
    }
  }, []);

  /** A chat edit of one element, put in place with `updateSection` like a toolbar change. */
  const applyElement = useCallback(
    (sectionId: string, path: number[], html: string): SiteChange | null => {
      const section = siteRef.current.sections.find((s) => s.id === sectionId);
      const next = section && replaceElementAt(section.html, path, html);
      if (!next) return null;
      return applyRemote({ type: "updateSection", id: sectionId, html: next });
    },
    [applyRemote],
  );

  /** Applies undo changes in order; false when one of them fails. */
  const applyUndo = useCallback((changes: SiteChange[]): boolean => {
    let next = siteRef.current;
    try {
      for (const change of changes) next = applyChange(next, change).site;
    } catch (error) {
      captureError(error, { where: "editor_undo" });
      return false;
    }
    siteRef.current = next;
    setSite(next);
    setSelection((s) => (s && next.sections.some((x) => x.id === s.sectionId && !x.hidden) ? s : null));
    return true;
  }, []);

  /** One chat request's changes become one undo step, tied to its change card. */
  const recordEdit = useCallback((changes: SiteChange[], cardId: number) => {
    history.current.push({ undo: changes, label: "The AI edit", at: Date.now(), card: cardId });
    if (history.current.length > HISTORY_LIMIT) history.current.shift();
    setUndoCount(history.current.length);
  }, []);

  // Building again starts over from what the editor opened with: a blank page or the template.
  const resetSite = useCallback(() => {
    const fresh = initialSite;
    siteRef.current = fresh;
    setSite(fresh);
    markChange.current("ai");
    setSelection(null);
    history.current = [];
    setUndoCount(0);
  }, [initialSite]);

  const getSiteId = useCallback(() => siteIdRef.current, []);
  const getSite = useCallback(() => siteRef.current, []);
  const billing = useBilling();
  const { setEditsLeft, openPaywall } = billing;
  const onPaywall = useCallback(() => openPaywall("ai_limit"), [openPaywall]);
  const agent = useAgent({
    getSiteId,
    getSite,
    applyRemote,
    applyElement,
    recordEdit,
    resetSite,
    onEditsLeft: setEditsLeft,
    onPaywall,
  });
  const locked = agent.busy;
  const { markUndone } = agent;

  const autosave = useAutosave({
    site,
    getSite,
    initial: saved ? { siteId: givenSiteId, revision: saved.revision } : null,
    busy: agent.busy,
  });
  const { markChange: markAutosave, dropVersion } = autosave;
  useEffect(() => {
    markChange.current = markAutosave;
  }, [markAutosave]);

  const commit: Commit = useCallback(
    (change, meta) => {
      if (locked) return null;
      let result;
      try {
        result = applyChange(siteRef.current, change);
      } catch (error) {
        if (!(error instanceof SiteError)) captureError(error, { where: "editor_commit", change: change.type });
        showToast(error instanceof SiteError ? error.message : "That change didn’t work. Try again.");
        return null;
      }
      siteRef.current = result.site;
      setSite(result.site);
      markChange.current("edit");

      const now = Date.now();
      const last = history.current.at(-1);
      if (meta.coalesce && last?.coalesce === meta.coalesce && now - last.at < COALESCE_MS) {
        // Same gesture (dragging the color picker): keep the first undo, send no second event.
        last.at = now;
        return result;
      }
      history.current.push({ undo: [result.undo], label: result.label, coalesce: meta.coalesce, at: now });
      if (history.current.length > HISTORY_LIMIT) history.current.shift();
      setUndoCount(history.current.length);
      track("site_edited", { site_id: siteIdRef.current, kind: meta.kind });
      return result;
    },
    [showToast, locked],
  );

  /** Undoes the last step, or the step of one change card. */
  const undo = useCallback(
    (cardId?: number) => {
      if (locked) return;
      const index = cardId === undefined ? history.current.length - 1 : history.current.findIndex((e) => e.card === cardId);
      const entry = history.current[index];
      if (!entry) {
        showToast(cardId === undefined ? "Nothing to undo." : "That change can’t be undone any more.");
        return;
      }
      history.current.splice(index, 1);
      setUndoCount(history.current.length);
      const changes = entry.restore ? changesBetween(siteRef.current, entry.restore.site) : entry.undo;
      if (!applyUndo(changes)) {
        showToast("That couldn’t be undone.");
        return;
      }
      markChange.current("undo");
      if (entry.restore) dropVersion(entry.restore.versionId);
      if (entry.card !== undefined) markUndone(entry.card);
      showToast(`Undone: ${entry.label.charAt(0).toLowerCase()}${entry.label.slice(1)}.`);
    },
    [applyUndo, dropVersion, locked, markUndone, showToast],
  );

  // A new draft starts building from the prompt waiting from the landing page or /new.
  const beginBuild = useEffectEvent(async () => {
    const prompt = readWaitingPrompt();
    if (!prompt) {
      router.replace("/new");
      return;
    }
    // Save the site first, so every section the AI writes is saved as it lands.
    const created = await createSiteAction(initialSite).catch(() => ({ error: "unreachable" }));
    if ("id" in created) {
      siteIdRef.current = created.id;
      autosave.start(created.id, created.revision, initialSite);
      // The address becomes the site's own, without leaving the page.
      window.history.replaceState(null, "", `/editor/${created.id}`);
    } else {
      siteIdRef.current = newDraftId();
      showToast("Your site couldn’t be saved, so changes stay in this tab only.");
    }
    void agent.build(prompt, { template });
  });
  useEffect(() => {
    if (start !== "build") return;
    // On the next tick, so React's development double-mount doesn't start two builds.
    const timer = setTimeout(beginBuild, 0);
    return () => clearTimeout(timer);
  }, [start]);

  // New classes (bold, alignment, a duplicated section) need CSS the page doesn't have yet.
  useEffect(() => {
    const names = classNamesIn(site);
    if (names.every((name) => cssClasses.current.has(name))) return;
    let cancelled = false;
    cssForClasses(names)
      .then((next) => {
        if (cancelled) return;
        cssClasses.current = new Set(names);
        setCss(next);
      })
      .catch((error: unknown) => captureError(error, { where: "editor_css" }));
    return () => {
      cancelled = true;
    };
  }, [site]);

  // ⌘Z / Ctrl+Z and Escape when focus is in the editor, outside the page and form fields.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undo();
      } else if (event.key === "Escape") {
        if (preview) setPreview(false);
        else setSelection(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, preview]);

  const select = useCallback((next: Selection | null) => {
    setSelection(next);
    setDrawer((d) => (next && d ? null : d));
  }, []);

  const togglePanel = () => (narrow ? setDrawer((d) => (d === "panel" ? null : "panel")) : setPanelOpen((o) => !o));
  const rightShown = narrow ? drawer === "panel" : panelOpen;

  const columns = preview || narrow ? "grid-cols-[minmax(0,1fr)]" : panelOpen ? "grid-cols-[340px_minmax(0,1fr)_300px]" : "grid-cols-[340px_minmax(0,1fr)]";

  async function onPublish() {
    if (autosave.status === "off") {
      showToast("Publishing works on your own sites. Start one from the home page.");
      return;
    }
    if (!live.slug) return setPublishMode("claim");
    if (!unpublished) return setPublishMode("live");
    setPublishing(true);
    const problem = await publish(siteIdRef.current, siteRef.current, setLive, () => {});
    setPublishing(false);
    showToast(problem ?? "Changes published");
  }

  const sidePanel = "flex min-h-0 flex-col overflow-hidden bg-[linear-gradient(180deg,#0a1d11,#071509)]";
  const drawerPanel = "absolute inset-y-0 z-20 w-[min(340px,92vw)] shadow-[0_20px_60px_rgb(0_0_0/0.6)]";

  return (
    <div className="grid h-dvh grid-rows-[56px_minmax(0,1fr)] overflow-hidden bg-ed-bg text-[13.5px] leading-[1.45] text-ed-ink [color-scheme:dark]">
      <header className="flex min-w-0 items-center gap-3 border-b border-white/8 bg-[linear-gradient(180deg,#030c06,#071a0e)] px-3.5 max-[640px]:gap-2 max-[640px]:px-2.5">
        <Link href="/dashboard" aria-label="Your sites" title="Your sites" className="flex flex-none">
          <i className="folio-mark" />
        </Link>
        <div className="flex min-w-0 flex-col border-l border-white/13 pl-3 leading-[1.2] max-[480px]:hidden">
          <b className="truncate text-[13.5px]">{site.page.name}</b>
          <span
            role="status"
            className={`truncate text-xs max-[640px]:hidden ${["error", "conflict", "gone"].includes(autosave.status) ? "text-[#ff9a8a]" : "text-ed-muted"}`}
          >
            {autosave.status === "off"
              ? status
              : ["saved", "pending", "saving"].includes(autosave.status)
                ? `${live.slug ? (unpublished ? "Unpublished changes" : "Live") : "Draft"} · ${SAVE_TEXT[autosave.status]}`
                : SAVE_TEXT[autosave.status]}
          </span>
        </div>
        {autosave.status === "conflict" ? (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full border border-[#ff9a8a]/40 px-3 py-[5px] text-xs font-medium text-[#ffd2ca] hover:border-[#ff9a8a]"
          >
            Reload
          </button>
        ) : null}
        {autosave.status === "gone" ? (
          <Link href="/dashboard" className="rounded-full border border-white/15 px-3 py-[5px] text-xs font-medium text-ed-ink no-underline">
            Your sites
          </Link>
        ) : null}
        <span className="flex-1" />
        {narrow && !preview ? (
          <TopIconButton
            label="Agent"
            pressed={drawer === "agent"}
            onClick={() => setDrawer((d) => (d === "agent" ? null : "agent"))}
          >
            <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
          </TopIconButton>
        ) : null}
        <div role="group" aria-label="Preview size" className="flex gap-0.5 rounded-[10px] border border-white/13 bg-black/35 p-[3px]">
          {(["desktop", "phone"] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-label={d === "desktop" ? "Desktop preview" : "Phone preview"}
              title={d === "desktop" ? "Desktop" : "Phone"}
              aria-pressed={device === d}
              onClick={() => setDevice(d)}
              className={`grid h-7 w-[38px] place-items-center rounded-[7px] ${device === d ? "bg-lime/15 text-lime" : "text-ed-muted hover:text-ed-ink"}`}
            >
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {d === "desktop" ? (
                  <>
                    <rect x="2.5" y="4" width="19" height="12.5" rx="2" />
                    <path d="M8 20.5h8M12 16.5v4" />
                  </>
                ) : (
                  <>
                    <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
                    <path d="M11 18h2" />
                  </>
                )}
              </svg>
            </button>
          ))}
        </div>
        <span className="flex-1 max-[640px]:hidden" />
        {billing.edits ? (
          <span
            title={`${billing.edits.limit} AI edits a month. Editing by hand is always free.`}
            className="flex items-center gap-1.5 text-[12.5px] whitespace-nowrap text-ed-muted max-[900px]:hidden"
          >
            <i
              aria-hidden="true"
              className={`size-[7px] rounded-full ${billing.edits.left ? "bg-lime shadow-[0_0_6px_var(--color-lime)]" : "bg-[#ff9a8a]"}`}
            />
            {billing.edits.left} AI {billing.edits.left === 1 ? "edit" : "edits"} left
          </span>
        ) : null}
        {billing.pro ? (
          <span className="rounded-full border border-lime/40 px-2.5 py-[3px] text-xs font-semibold text-lime max-[900px]:hidden">Pro</span>
        ) : (
          <Link
            href="/pricing"
            className="rounded-full bg-lime px-3 py-[5px] text-xs font-semibold text-[#0b1a12] no-underline hover:brightness-105 max-[900px]:hidden"
          >
            Upgrade
          </Link>
        )}
        <button
          type="button"
          title="Undo (⌘Z)"
          disabled={!undoCount || locked}
          onClick={() => undo()}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/13 bg-white/4 px-3.5 py-[7px] font-medium whitespace-nowrap hover:border-lime/45 disabled:cursor-default disabled:opacity-40 disabled:hover:border-white/13 max-[640px]:px-2.5"
        >
          <span aria-hidden="true">↶</span>
          <span className="max-[640px]:sr-only">Undo</span>
        </button>
        <button
          type="button"
          aria-pressed={preview}
          onClick={() => {
            setPreview((p) => !p);
            setSelection(null);
            setDrawer(null);
          }}
          className="inline-flex items-center rounded-full border border-white/13 bg-white/4 px-3.5 py-[7px] font-medium whitespace-nowrap hover:border-lime/45 max-[640px]:px-2.5"
        >
          {preview ? "Exit preview" : "Preview"}
        </button>
        {autosave.status !== "off" ? (
          <TopIconButton label="Site settings" pressed={publishMode === "settings"} onClick={() => setPublishMode("settings")}>
            <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </TopIconButton>
        ) : null}
        <button
          type="button"
          disabled={locked || publishing}
          title={locked ? "Available when the agent is done" : undefined}
          onClick={() => void onPublish()}
          className="inline-flex items-center rounded-full bg-lime px-4 py-[7px] font-semibold whitespace-nowrap text-[#0b1a12] shadow-[0_8px_24px_-12px_rgb(214_247_107/0.7)] disabled:cursor-default disabled:opacity-50 max-[640px]:px-3"
        >
          {publishing ? "Publishing…" : !live.slug ? "Publish" : unpublished ? "Publish changes" : "Published"}
        </button>
        {!preview ? (
          <TopIconButton label="Toggle the Look panel" pressed={rightShown} onClick={togglePanel}>
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <path d="M15 4v16" />
          </TopIconButton>
        ) : null}
      </header>

      <div className={`relative grid min-h-0 ${columns}`}>
        {!preview && (!narrow || drawer === "agent") ? (
          <aside
            aria-label="Agent"
            className={`${sidePanel} border-r border-white/8 ${narrow ? `${drawerPanel} left-0` : ""}`}
          >
            <AgentPanel
              chat={agent.chat}
              busy={agent.busy}
              intro={
                start === "build"
                  ? "Getting ready to write your page."
                  : "Click anything to select it, double-click text to change it, and use the Look and Sections tabs on the right for the rest."
              }
              selection={selection}
              onClear={() => setSelection(null)}
              onRetry={agent.retry}
              onSend={(text) => void agent.edit(text, selection)}
              onUndoCard={(id) => undo(id)}
            />
          </aside>
        ) : null}

        <Canvas
          site={site}
          css={css}
          device={device}
          preview={preview || locked}
          flash={flash}
          selection={selection}
          onSelect={select}
          onCommit={commit}
          onUndo={() => undo()}
          onToast={showToast}
          onUpload={
            autosave.status !== "off" ? (file, onProgress) => uploadImage(file, siteIdRef.current, onProgress) : undefined
          }
        />

        {!preview && rightShown ? (
          <aside
            aria-label="Page settings"
            inert={locked}
            title={locked ? "Available when the agent is done" : undefined}
            className={`${sidePanel} border-l border-white/8 ${narrow ? `${drawerPanel} right-0 w-[min(300px,92vw)]` : ""}`}
          >
            <div role="tablist" aria-label="Page settings" className="flex gap-1 border-b border-white/8 p-2">
              {(["look", "sections"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  id={`tab-${t}`}
                  aria-selected={tab === t}
                  aria-controls="panel-body"
                  onClick={() => setTab(t)}
                  className={`flex-1 rounded-lg p-[7px] font-medium ${tab === t ? "bg-white/8 text-ed-ink" : "text-ed-muted hover:text-ed-ink"}`}
                >
                  {t === "look" ? "Look" : "Sections"}
                </button>
              ))}
            </div>
            <div id="panel-body" role="tabpanel" aria-labelledby={`tab-${tab}`} className={`min-h-0 flex-1 overflow-auto pt-1 pb-[60px] ${locked ? "opacity-50" : ""}`}>
              {tab === "look" ? (
                <LookPanel site={site} onCommit={commit} />
              ) : (
                <SectionsPanel site={site} onCommit={commit} onSelect={select} onToast={showToast} />
              )}
            </div>
          </aside>
        ) : null}
      </div>

      {publishMode ? (
        <PublishDialog
          mode={publishMode}
          site={site}
          getSiteId={getSiteId}
          live={live}
          onMode={setPublishMode}
          onPageInfo={(page) => commit({ type: "setPageInfo", page }, { kind: "page" })?.site ?? null}
          onLive={setLive}
          onToast={(message) => showToast(message)}
        />
      ) : null}
      <Toast toast={toast} onUndo={() => undo()} onDone={() => setToast(null)} />
    </div>
  );
}

function TopIconButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`grid size-8 flex-none place-items-center rounded-lg hover:bg-white/7 hover:text-ed-ink ${pressed ? "text-ed-ink" : "text-ed-muted"}`}
    >
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
    </button>
  );
}
