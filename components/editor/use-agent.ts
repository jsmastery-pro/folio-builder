"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { readAiEvents, type AiEvent } from "@/lib/ai/protocol";
import { captureError, track } from "@/lib/analytics/client";
import type { SiteChange } from "@/lib/site/functions";
import type { TemplateId } from "@/lib/site/templates/catalog";
import type { Site } from "@/lib/site/types";
import { clearWaitingPrompt } from "@/lib/waiting-prompt";

import { elementHtmlAt, type Selection } from "./dom";

export type ChatItem =
  | { id: number; kind: "ai"; text: string }
  | { id: number; kind: "user"; text: string; mention?: string }
  | { id: number; kind: "card"; title?: string; steps: { tool: string; summary: string }[]; undoable?: boolean; undone?: boolean }
  | { id: number; kind: "error"; text: string; retry: boolean };

/** A chat item before it gets its id (Omit on each member of the union). */
export type NewChatItem = ChatItem extends infer T ? (T extends ChatItem ? Omit<T, "id"> : never) : never;

type Options = {
  getSiteId: () => string;
  getSite: () => Site;
  /** Applies a change from the AI to the editor's site. Returns its undo, or null if it failed. */
  applyRemote: (change: SiteChange, css?: string) => SiteChange | null;
  /** Puts a chat edit of one element in place. Returns its undo, or null if it failed. */
  applyElement: (sectionId: string, path: number[], html: string) => SiteChange | null;
  /** Puts one chat request's changes on the undo stack as one step, tied to its change card. */
  recordEdit: (undo: SiteChange[], cardId: number) => void;
  /** Starts the page over from a blank site, before a build. */
  resetSite: () => void;
  /** The server's count of AI edits left this month and the month's number, after each AI request. */
  onEditsLeft: (left: number, limit: number | null) => void;
  /** This month's AI edits are used up: show the paywall instead of running the edit. */
  onPaywall: () => void;
};

let nextId = 1;

/** The Agent panel's state: the chat, and the AI runs that feed it. */
export function useAgent({ getSiteId, getSite, applyRemote, applyElement, recordEdit, resetSite, onEditsLeft, onPaywall }: Options) {
  const [chat, setChat] = useState<ChatItem[]>([]);
  const [busy, setBusy] = useState(false);
  const chatRef = useRef(chat);
  const lastBuild = useRef<{ prompt: string; template?: TemplateId } | null>(null);
  const running = useRef<AbortController | null>(null);

  useEffect(() => {
    chatRef.current = chat;
  }, [chat]);

  const push = useCallback((value: NewChatItem, id = nextId++) => {
    setChat((c) => [...c, { ...value, id } as ChatItem]);
    return id;
  }, []);
  const update = useCallback((id: number, fn: (item: ChatItem) => ChatItem) => {
    setChat((c) => c.map((x) => (x.id === id ? fn(x) : x)));
  }, []);

  /**
   * Reads one AI run's events into the chat and the page. A build shows each step
   * as its own card; a chat edit gathers its steps into one card with Undo.
   */
  const consume = useCallback(
    async (response: Response, mode: "build" | "edit"): Promise<boolean> => {
      const left = response.headers.get("x-ai-edits-left");
      const limit = response.headers.get("x-ai-edits-limit");
      if (left !== null && /^\d+$/.test(left)) onEditsLeft(Number(left), limit && /^\d+$/.test(limit) ? Number(limit) : null);
      if (response.status === 402) {
        const data = (await response.json().catch(() => null)) as { error?: string; paywall?: string } | null;
        push({ kind: "ai", text: data?.error ?? "You’re out of AI edits this month. Editing by hand is always free." });
        if (data?.paywall) onPaywall();
        return false;
      }
      if (!response.ok || !response.body) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        push({ kind: "error", text: data?.error ?? "The AI didn’t answer. Try again in a moment.", retry: mode === "build" });
        return false;
      }
      let finished = false;
      let card: { id: number; steps: { tool: string; summary: string }[] } | null = null;
      const undo: SiteChange[] = [];

      for await (const event of readAiEvents(response.body)) handle(event);

      const done = card as { id: number } | null;
      if (done && undo.length) {
        recordEdit([...undo].reverse(), done.id);
        update(done.id, (x) => ({ ...x, undoable: true }) as ChatItem);
      }
      return finished;

      function handle(event: AiEvent) {
        switch (event.type) {
          case "message":
            push({ kind: "ai", text: event.text });
            break;
          case "step": {
            const step = { tool: event.tool, summary: event.summary };
            if (mode === "build") push({ kind: "card", steps: [step] });
            else if (!card) {
              card = { id: nextId++, steps: [step] };
              push({ kind: "card", title: "1 change", steps: card.steps }, card.id);
            } else {
              const steps = [...card.steps, step];
              card = { ...card, steps };
              update(card.id, (x) => ({ ...x, title: `${steps.length} changes`, steps }) as ChatItem);
            }
            break;
          }
          case "change": {
            const u = applyRemote(event.change, event.css);
            if (u) undo.push(u);
            break;
          }
          case "element": {
            const u = applyElement(event.sectionId, event.path, event.html);
            if (u) undo.push(u);
            break;
          }
          case "done":
            finished = true;
            break;
          case "error":
            push({ kind: "error", text: event.message, retry: mode === "build" });
            break;
        }
      }
    },
    [applyElement, applyRemote, onEditsLeft, onPaywall, push, recordEdit, update],
  );

  /** Runs one AI request with a fresh abort controller and the busy state around it. */
  const run = useCallback(
    async (start: (signal: AbortSignal) => Promise<void>, where: string, lost: string) => {
      running.current?.abort();
      const controller = new AbortController();
      running.current = controller;
      setBusy(true);
      try {
        await start(controller.signal);
      } catch (error) {
        if (controller.signal.aborted) return;
        captureError(error, { where });
        push({ kind: "error", text: lost, retry: where === "ai_build_client" });
      } finally {
        if (running.current === controller) {
          running.current = null;
          setBusy(false);
        }
      }
    },
    [push],
  );

  const build = useCallback(
    async (prompt: string, { retry = false, template }: { retry?: boolean; template?: TemplateId } = {}) => {
      lastBuild.current = { prompt, template };
      if (retry) {
        resetSite();
        push({ kind: "ai", text: "Starting over." });
      } else {
        push({ kind: "user", text: prompt.length > 240 ? `${prompt.slice(0, 240)}…` : prompt });
      }
      await run(
        async (signal) => {
          const response = await fetch("/api/ai/build", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt, siteId: getSiteId(), ...(template ? { template } : {}) }),
            signal,
          });
          // The prompt has done its job once a draft is built.
          if (await consume(response, "build")) {
            clearWaitingPrompt();
            // Browser-side on purpose: PostHog surveys only trigger on browser events.
            track("site_build_finished", { site_id: getSiteId(), start: template ? "template" : "prompt" });
          }
        },
        "ai_build_client",
        "The connection dropped while your page was being written.",
      );
    },
    [consume, getSiteId, push, resetSite, run],
  );

  const edit = useCallback(
    async (request: string, selection: Selection | null) => {
      const history = chatRef.current
        .flatMap((x): { role: "user" | "assistant"; text: string }[] =>
          x.kind === "user"
            ? [{ role: "user" as const, text: x.text }]
            : x.kind === "ai"
              ? [{ role: "assistant" as const, text: x.text }]
              : [],
        )
        .slice(-6);
      const site = getSite();
      const section = selection ? site.sections.find((s) => s.id === selection.sectionId) : undefined;
      const html = section && selection?.path.length ? (elementHtmlAt(section.html, selection.path) ?? "") : "";

      push({ kind: "user", text: request, mention: section ? selection?.label : undefined });
      await run(
        async (signal) => {
          const response = await fetch("/api/ai/edit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              siteId: getSiteId(),
              request,
              site,
              selection: section && selection ? { ...selection, html } : null,
              history,
            }),
            signal,
          });
          await consume(response, "edit");
        },
        "ai_edit_client",
        "The connection dropped before the change was made. Try again.",
      );
    },
    [consume, getSite, getSiteId, push, run],
  );

  const retry = useCallback(() => {
    if (lastBuild.current) void build(lastBuild.current.prompt, { retry: true, template: lastBuild.current.template });
  }, [build]);

  const markUndone = useCallback(
    (cardId: number) => update(cardId, (x) => ({ ...x, undone: true }) as ChatItem),
    [update],
  );

  // Leaving the editor stops the run (and the model calls on the server).
  useEffect(() => () => running.current?.abort(), []);

  return { chat, busy, build, edit, retry, markUndone };
}
