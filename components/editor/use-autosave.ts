"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { captureError } from "@/lib/analytics/client";
import type { Site } from "@/lib/site/types";

/** Wait this long after the last change before saving. */
const QUIET_MS = 1500;
/** Never wait longer than this while changes keep coming (the AI writing a page). */
const MAX_WAIT_MS = 5000;
const RETRY_MS = [3000, 6000, 15000, 30000];

export type SaveStatus = "off" | "saved" | "pending" | "saving" | "error" | "conflict" | "gone";

/**
 * What changed, for versions:
 * - "edit": a hand edit; the next save keeps the page as it was before as a version.
 * - "ai": a change from the AI; one version per AI request, not one per section.
 * - "undo": stepping back; it never adds a version.
 */
export type ChangeKind = "edit" | "ai" | "undo";

type Target = { siteId: string; revision: number };

/**
 * Autosave for the editor: saves the whole site a moment after the user stops
 * editing, one save at a time, with the newest site. `getSite` reads the latest
 * site; the `site` value only tells the hook that something changed.
 */
export function useAutosave({
  site,
  getSite,
  initial,
  busy,
}: {
  site: Site;
  getSite: () => Site;
  initial: Target | null;
  busy: boolean;
}) {
  const [status, setStatus] = useState<SaveStatus>(initial ? "saved" : "off");
  const target = useRef<Target | null>(initial);
  const saved = useRef<Site>(site);
  const versionNeeded = useRef(false);
  const aiVersioned = useRef(false);
  const removeQueue = useRef<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstUnsavedAt = useRef<number | null>(null);
  const inFlight = useRef(false);
  const failures = useRef(0);
  const stopped = useRef(false);
  const saveRef = useRef<() => void>(() => {});

  const dirty = useCallback(() => !!target.current && getSite() !== saved.current, [getSite]);

  const schedule = useCallback((delay?: number) => {
    if (timer.current) clearTimeout(timer.current);
    const now = Date.now();
    firstUnsavedAt.current ??= now;
    const wait = delay ?? Math.max(0, Math.min(QUIET_MS, firstUnsavedAt.current + MAX_WAIT_MS - now));
    timer.current = setTimeout(() => saveRef.current(), wait);
  }, []);

  const save = useCallback(async () => {
    timer.current = null;
    const to = target.current;
    if (!to || stopped.current || inFlight.current) return;
    const draft = getSite();
    if (draft === saved.current) {
      setStatus("saved");
      return;
    }

    inFlight.current = true;
    firstUnsavedAt.current = null;
    const addVersion = versionNeeded.current;
    const removeVersions = removeQueue.current;
    versionNeeded.current = false;
    removeQueue.current = [];
    setStatus("saving");

    let response: Response | null = null;
    try {
      response = await fetch(`/api/sites/${to.siteId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft, baseRevision: to.revision, addVersion, removeVersions }),
      });
    } catch {
      response = null;
    }
    inFlight.current = false;

    if (response?.ok) {
      const { revision } = (await response.json()) as { revision: number };
      target.current = { ...to, revision };
      saved.current = draft;
      failures.current = 0;
      if (getSite() !== draft) {
        setStatus("pending");
        schedule();
      } else {
        setStatus("saved");
      }
      return;
    }

    if (response?.status === 409 || response?.status === 404) {
      stopped.current = true;
      setStatus(response.status === 409 ? "conflict" : "gone");
      return;
    }

    // Network or server trouble: keep what this save carried, and try again.
    versionNeeded.current ||= addVersion;
    removeQueue.current = [...removeVersions, ...removeQueue.current];
    if (response) captureError(new Error(`Autosave failed with status ${response.status}`), { where: "editor_autosave" });
    setStatus("error");
    schedule(RETRY_MS[Math.min(failures.current++, RETRY_MS.length - 1)]);
  }, [getSite, schedule]);

  useEffect(() => {
    saveRef.current = () => void save();
  }, [save]);

  // Every change to the site schedules a save.
  useEffect(() => {
    if (!target.current || stopped.current || site === saved.current) return;
    if (!inFlight.current) setStatus((s) => (s === "error" ? s : "pending"));
    schedule();
  }, [site, schedule]);

  // One version per AI request: the next request may add one again.
  useEffect(() => {
    if (!busy) aiVersioned.current = false;
  }, [busy]);

  // Save right away when the tab is hidden, and warn before leaving with unsaved changes.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden" && dirty()) void save();
    };
    const onLeave = (event: BeforeUnloadEvent) => {
      if (dirty() && !stopped.current) event.preventDefault();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onLeave);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [dirty, save]);

  const markChange = useCallback((kind: ChangeKind) => {
    if (kind === "edit") versionNeeded.current = true;
    else if (kind === "ai" && !aiVersioned.current) {
      versionNeeded.current = true;
      aiVersioned.current = true;
    }
  }, []);

  /** A saved version undo has stepped back past; it's deleted with the next save. */
  const dropVersion = useCallback((id: string) => {
    removeQueue.current.push(id);
  }, []);

  /** Turns saving on for a site that was just created. */
  const start = useCallback(
    (siteId: string, revision: number, savedSite: Site) => {
      target.current = { siteId, revision };
      saved.current = savedSite;
      setStatus(getSite() === savedSite ? "saved" : "pending");
      if (getSite() !== savedSite) schedule();
    },
    [getSite, schedule],
  );

  return { status, markChange, dropVersion, start };
}
