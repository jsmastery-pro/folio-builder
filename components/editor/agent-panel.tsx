"use client";

import { useEffect, useRef, useState } from "react";

import type { Selection } from "./dom";
import type { ChatItem } from "./use-agent";

type Props = {
  chat: ChatItem[];
  busy: boolean;
  /** Shown when the chat is empty. */
  intro: string;
  selection: Selection | null;
  onClear: () => void;
  /** Sends a request to the agent. Left out while chat edits aren't available. */
  onSend?: (text: string) => void;
  onRetry: () => void;
  onUndoCard?: (id: number) => void;
};

/** Suggestions under the composer, from docs/prototype/editor.html (minus the ones for later steps). */
const CHIPS = ["Make it feel more playful", "Make my name bigger", "Make the bio shorter", "Use the Swiss fonts"];

/** The left panel: the agent's chat, as in docs/prototype/editor.html. */
export function AgentPanel({ chat, busy, intro, selection, onClear, onSend, onRetry, onUndoCard }: Props) {
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the newest message in view.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [chat, busy]);

  const canSend = Boolean(onSend) && !busy;
  const send = (value: string) => {
    const v = value.trim();
    if (!v || !onSend || busy) return;
    onSend(v);
    setText("");
  };

  return (
    <>
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5">
        <b className="text-sm">Agent</b>
        <span className="text-[11.5px] text-ed-muted">edits your page data, never code</span>
      </div>

      <div
        ref={listRef}
        role="log"
        aria-label="Conversation with the agent"
        aria-live="polite"
        className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-auto px-4 pt-1 pb-4 [&>*]:shrink-0"
      >
        {chat.length === 0 ? <p className="m-0 max-w-[94%] text-[#d5e6d9]">{intro}</p> : null}
        {chat.map((entry) => (
          <ChatEntry key={entry.id} entry={entry} onRetry={onRetry} onUndoCard={onUndoCard} busy={busy} />
        ))}
        {busy ? (
          <span className="inline-flex gap-1 py-1" aria-label="The agent is working">
            {[0, 1, 2].map((i) => (
              <i
                key={i}
                className="size-1.5 animate-pulse rounded-full bg-ed-muted"
                style={{ animationDelay: `${i * 0.2}s` }}
              />
            ))}
          </span>
        ) : null}
      </div>

      <div className="border-t border-white/8 p-3">
        <div className="mb-2 flex min-h-5 items-center gap-1.5 text-xs text-ed-muted">
          {selection ? (
            <>
              Talking about{" "}
              <b className="rounded-md bg-lime/12 px-[7px] py-px font-semibold text-lime">@{selection.label}</b>
              <button type="button" onClick={onClear} className="text-xs text-ed-muted underline hover:text-ed-ink">
                Clear
              </button>
            </>
          ) : (
            "Click anything on the page to talk about just that."
          )}
        </div>
        {onSend ? (
          <div className="mb-[9px] flex flex-wrap gap-[5px]">
            {CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={!canSend}
                onClick={() => send(chip)}
                className="rounded-full border border-white/13 px-2.5 py-1 text-xs text-[#c9dccd] hover:border-lime hover:text-lime disabled:opacity-40 disabled:hover:border-white/13 disabled:hover:text-[#c9dccd]"
              >
                {chip}
              </button>
            ))}
          </div>
        ) : null}
        <form
          className={`flex gap-1.5 rounded-[14px] border border-white/13 bg-black/25 py-1.5 pr-1.5 pl-3 focus-within:border-lime/60 ${onSend ? "" : "opacity-60"}`}
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!onSend}
            maxLength={2000}
            autoComplete="off"
            aria-label="Ask the agent for a change"
            placeholder={onSend ? "Ask for a change…" : "Ask for a change… (coming soon)"}
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#6e8576]"
          />
          <button
            type="submit"
            disabled={!canSend || !text.trim()}
            className="rounded-full border border-lime bg-lime px-3.5 py-[7px] font-semibold text-ink shadow-[0_0_22px_-6px_rgb(214_247_107/0.7)] disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </>
  );
}

function ChatEntry({
  entry,
  busy,
  onRetry,
  onUndoCard,
}: {
  entry: ChatItem;
  busy: boolean;
  onRetry: () => void;
  onUndoCard?: (id: number) => void;
}) {
  if (entry.kind === "user") {
    return (
      <p className="m-0 max-w-[94%] self-end rounded-[14px_14px_4px_14px] bg-ed-bubble px-3 py-2 whitespace-pre-wrap text-[#f2faf3]">
        {entry.mention ? (
          <em className="mr-1 rounded-[5px] bg-lime/18 px-1 text-lime not-italic">@{entry.mention}</em>
        ) : null}
        {entry.text}
      </p>
    );
  }
  if (entry.kind !== "card" && entry.kind !== "error") {
    return <p className="m-0 max-w-[94%] text-[#d5e6d9]">{entry.text}</p>;
  }
  if (entry.kind === "error") {
    return (
      <div role="alert" className="max-w-[94%] rounded-xl border border-[#ff9a8a]/30 bg-[#ff9a8a]/8 px-3 py-2 text-[#ffd2ca]">
        {entry.text}
        {entry.retry ? (
          <button
            type="button"
            disabled={busy}
            onClick={onRetry}
            className="mt-2 block rounded-full border border-white/13 bg-white/4 px-3 py-1 text-xs font-medium text-ed-ink hover:border-lime/45 disabled:opacity-40"
          >
            Build it again
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <div className={`overflow-hidden rounded-xl border border-white/13 bg-white/2 ${entry.undone ? "opacity-50" : ""}`}>
      {entry.title ? (
        <header className="flex items-center justify-between bg-glow/14 px-[11px] py-[7px] text-[12.5px] font-medium">
          <span>{entry.undone ? `${entry.title} (undone)` : entry.title}</span>
          {entry.undoable && !entry.undone && onUndoCard ? (
            <button type="button" onClick={() => onUndoCard(entry.id)} className="text-[12.5px] text-lime underline">
              Undo
            </button>
          ) : null}
        </header>
      ) : null}
      <ul className="m-0 list-none p-0">
        {entry.steps.map((step, i) => (
          <li key={i} className="flex flex-col gap-px border-t border-white/8 px-[11px] py-[7px] text-[12.5px] text-[#d5e6d9] first:border-t-0">
            <code className="font-mono text-[11px] text-lime">{step.tool}</code>
            {step.summary}
          </li>
        ))}
      </ul>
    </div>
  );
}
