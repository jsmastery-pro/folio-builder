"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, use, useState, useTransition } from "react";

import { useBilling } from "@/components/billing/billing";
import { deleteSiteAction } from "@/lib/site-actions";
import type { ViewStats } from "@/lib/site-stats";
import type { Theme } from "@/lib/site/types";

type Props = {
  id: string;
  name: string;
  /** "2 hours ago", worked out on the server. */
  edited: string;
  editedIso: string;
  colors: Theme["colors"];
  serif: boolean;
  /** The live address, when published. */
  slug: string | null;
  /** Views for all the user's sites, from PostHog. */
  stats: Promise<ViewStats>;
  /** The days `stats` covers: 7 on Free, null for the full history on Pro. */
  statsDays: number | null;
};

/** One site on the dashboard: a small preview in its own colors, its name, and Open or Delete. */
export function SiteCard({ id, name, edited, editedIso, colors, serif, slug, stats, statsDays }: Props) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  const remove = () =>
    startTransition(async () => {
      const { ok } = await deleteSiteAction(id).catch(() => ({ ok: false }));
      if (ok) router.refresh();
      else setFailed(true);
    });

  return (
    <article className={`overflow-hidden rounded-[16px] border border-white/10 bg-ed-panel ${pending ? "opacity-50" : ""}`}>
      <Link href={`/editor/${id}`} className="block no-underline" aria-label={`Open ${name}`}>
        <div className="flex aspect-[16/9] flex-col justify-between p-5" style={{ background: colors.bg, color: colors.fg }} aria-hidden="true">
          <div className="flex items-center justify-between">
            <span className="h-1.5 w-10 rounded-full opacity-40" style={{ background: colors.fg }} />
            <span className="h-4 w-12 rounded-full" style={{ background: colors.accent }} />
          </div>
          <div>
            <p className={`m-0 line-clamp-2 text-[26px] leading-[1.05] tracking-[-0.02em] ${serif ? "font-serif" : "font-semibold"}`}>{name}</p>
            <div className="mt-3 flex gap-1.5">
              <span className="h-1.5 w-24 rounded-full opacity-30" style={{ background: colors.fg }} />
              <span className="h-1.5 w-14 rounded-full opacity-30" style={{ background: colors.fg }} />
            </div>
          </div>
        </div>
      </Link>
      <div className="flex items-center gap-3 border-t border-white/8 px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 truncate text-[14.5px] font-semibold">
            <Link href={`/editor/${id}`} className="text-ed-ink no-underline hover:underline">
              {name}
            </Link>
          </h2>
          <p className="m-0 text-xs text-ed-muted">
            {slug ? (
              <>
                <a href={`/s/${slug}`} target="_blank" rel="noreferrer" className="font-medium text-[#47e07b] no-underline hover:underline">
                  Live at /s/{slug}
                </a>{" "}
                · edited <time dateTime={editedIso}>{edited}</time>
              </>
            ) : (
              <>
                Draft · edited <time dateTime={editedIso}>{edited}</time>
              </>
            )}
          </p>
          <Suspense fallback={<p className="m-0 mt-1 h-4 w-32 animate-pulse rounded bg-white/6 motion-reduce:animate-none" />}>
            <Views id={id} live={Boolean(slug)} stats={stats} days={statsDays} />
          </Suspense>
        </div>
        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="rounded-full px-3 py-1.5 text-xs font-medium text-ed-muted hover:bg-white/6 hover:text-ed-ink"
          >
            Delete
          </button>
        ) : null}
      </div>
      {confirming ? (
        <div role="alertdialog" aria-label={`Delete ${name}?`} className="border-t border-white/8 bg-[#ff9a8a]/6 px-4 py-3">
          <p className="m-0 text-[13px] text-[#ffd2ca]">
            {failed ? "That didn’t work. Try again." : `Delete “${name}”? This can’t be undone.`}
          </p>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              autoFocus
              disabled={pending}
              onClick={remove}
              className="rounded-full bg-[#ff9a8a] px-3.5 py-1.5 text-xs font-semibold text-ink disabled:opacity-60"
            >
              {pending ? "Deleting…" : "Delete site"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setConfirming(false);
                setFailed(false);
              }}
              className="rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-medium text-ed-ink hover:border-white/30"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

/** Views over the plan's window, the top places they came from, and on Free a way to see more. */
function Views({ id, live, stats, days }: { id: string; live: boolean; stats: Promise<ViewStats>; days: number | null }) {
  const all = use(stats);
  const { openPaywall } = useBilling();
  const mine = all?.[id];
  if (!live && !mine?.views) return null;
  if (!all) return <p className="m-0 mt-1 text-xs text-ed-muted">Views aren’t available right now.</p>;

  const more =
    days !== null ? (
      <>
        {" · "}
        <button type="button" onClick={() => openPaywall("stats")} className="font-medium text-lime hover:underline">
          See full history
        </button>
      </>
    ) : null;

  if (!mine?.views) {
    return (
      <p className="m-0 mt-1 text-xs text-ed-muted">
        {days === null ? "No views yet." : `No views in the last ${days} days.`}
        {more}
      </p>
    );
  }
  return (
    <p className="m-0 mt-1 text-xs text-ed-muted">
      <b className="font-semibold text-ed-ink">
        {mine.views.toLocaleString("en")} {mine.views === 1 ? "view" : "views"}
      </b>{" "}
      {days === null ? "in total" : `in the last ${days} days`}
      {mine.sources.length ? (
        <>
          {" · from "}
          {mine.sources.map((s) => `${s.name} ${s.views}`).join(", ")}
        </>
      ) : null}
      {more}
    </p>
  );
}
