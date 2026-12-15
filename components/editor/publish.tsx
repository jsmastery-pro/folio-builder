"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { useBilling } from "@/components/billing/billing";
import { onAccent } from "@/lib/site/render";
import { LIMITS, slugSchema, type PageInfo, type Site } from "@/lib/site/types";
import { checkSlugAction, publishSiteAction, unpublishSiteAction } from "@/lib/site-actions";

/** What's live: the address and the site as last published. */
export type LiveState = { slug: string | null; site: Site | null; at: string | null };

export type PublishMode = "claim" | "settings" | "live";

type Props = {
  mode: PublishMode;
  site: Site;
  /** The saved site's id (a new draft gets it once its build starts). */
  getSiteId: () => string;
  live: LiveState;
  onMode: (mode: PublishMode | null) => void;
  /** Changes the page info through setPageInfo; returns the new site, or null if refused. */
  onPageInfo: (page: Partial<PageInfo>) => Site | null;
  onLive: (live: LiveState) => void;
  onToast: (message: string) => void;
};

/** Lowercase letters, digits and single dashes, as the address is typed. */
function toSlug(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, 40);
}

function publicUrl(slug: string): string {
  return `${window.location.origin}/s/${slug}`;
}

/** Publish, share and site settings, as dialogs in the style of docs/prototype/editor.html. */
export function PublishDialog({ mode, site, getSiteId, live, onMode, onPageInfo, onLive, onToast }: Props) {
  const siteId = getSiteId();
  const ref = useRef<HTMLDialogElement>(null);
  // Set when this dialog just published, so the next view says "live".
  const [fresh, setFresh] = useState(false);
  const onLiveHere = (next: LiveState) => {
    setFresh(Boolean(next.slug));
    onLive(next);
  };
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="publish-title"
      onClose={() => onMode(null)}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      className="m-auto max-h-[92vh] w-[min(560px,calc(100vw-32px))] overflow-auto rounded-[22px] border border-white/12 bg-[linear-gradient(180deg,#0e2617,#0a1d11)] p-7 text-[14px] text-ed-ink shadow-[0_40px_90px_-30px_rgb(0_0_0/0.9),0_0_80px_-40px_rgb(71_224_123/0.5)] backdrop:bg-[rgb(2_8_4/0.62)] backdrop:backdrop-blur-[6px] max-[480px]:p-5"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={() => ref.current?.close()}
        className="absolute top-4 right-4 grid size-8 place-items-center rounded-full bg-white/8 text-sm hover:bg-white/14"
      >
        ✕
      </button>
      {mode === "claim" ? (
        <Claim site={site} siteId={siteId} onMode={onMode} onPageInfo={onPageInfo} onLive={onLiveHere} />
      ) : mode === "live" ? (
        <Share site={site} live={live} fresh={fresh} onToast={onToast} />
      ) : (
        <Settings site={site} siteId={siteId} live={live} onMode={onMode} onPageInfo={onPageInfo} onLive={onLiveHere} onToast={onToast} />
      )}
    </dialog>
  );
}

/** Publishes `site`, then shows the share dialog. */
export async function publish(siteId: string, site: Site, onLive: Props["onLive"], onMode: Props["onMode"]): Promise<string | null> {
  const result = await publishSiteAction(siteId, site).catch(() => null);
  if (!result) return "Publishing failed. Check your connection and try again.";
  if (!result.ok) return result.error;
  onLive({ slug: result.slug, site, at: result.publishedAt });
  onMode("live");
  return null;
}

// ---- First publish: claim the address ------------------------------------------------

type Parts = Omit<Props, "mode" | "getSiteId"> & { siteId: string };

function Claim({ site, siteId, onMode, onPageInfo, onLive }: Pick<Parts, "site" | "siteId" | "onMode" | "onPageInfo" | "onLive">) {
  const [slug, setSlug] = useState(site.page.slug);
  const check = useAvailability(siteId, slug);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function go() {
    if (check.state !== "free") return;
    setBusy(true);
    setError("");
    const next = slug === site.page.slug ? site : onPageInfo({ slug });
    const problem = next ? await publish(siteId, next, onLive, onMode) : "That address can’t be used.";
    setBusy(false);
    if (problem) setError(problem);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void go();
      }}
    >
      <Title>Claim your link</Title>
      <Sub>This is where people will find your page. You can change it later in settings.</Sub>
      <AddressField value={slug} onChange={setSlug} check={check} autoFocus />
      {error ? <p role="alert" className="mt-3 text-[13px] text-[#ff7a6b]">{error}</p> : null}
      <button
        type="submit"
        disabled={check.state !== "free" || busy}
        className="mt-6 w-full rounded-full bg-lime px-[18px] py-2.5 font-semibold text-[#0b1a12] shadow-[0_10px_30px_-12px_rgb(214_247_107/0.7)] disabled:opacity-50"
      >
        {busy ? "Publishing…" : "Publish my site"}
      </button>
    </form>
  );
}

// ---- After publishing: the link ------------------------------------------------------

function Share({ site, live, fresh, onToast }: Pick<Props, "site" | "live" | "onToast"> & { fresh: boolean }) {
  if (!live.slug) return null;
  const url = publicUrl(live.slug);
  const first = fresh;
  return (
    <>
      <Title>
        {first ? (
          <>
            Your site is <em className="text-[#d9f8c5]">live.</em>
          </>
        ) : (
          "Share your site"
        )}
      </Title>
      <Sub>Anyone with the link can see it. Changes go live when you publish again.</Sub>
      <div className="flex gap-2 max-[480px]:flex-col">
        <input readOnly value={url} aria-label="Your link" onFocus={(e) => e.target.select()} className={input} />
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(url).catch(() => {});
            onToast("Link copied");
          }}
          className="rounded-full bg-lime px-[18px] py-2.5 font-semibold whitespace-nowrap text-[#0b1a12]"
        >
          Copy link
        </button>
        <a href={url} target="_blank" rel="noreferrer" className={ghostButton}>
          Open
        </a>
      </div>
      <h4 className="mt-6 mb-2.5 text-sm font-semibold">How your link looks when shared</h4>
      <LinkPreview page={(live.site ?? site).page} accent={(live.site ?? site).theme.colors.accent} host={new URL(url).host} />
    </>
  );
}

// ---- Settings: address, share text, unpublish ------------------------------------------

function Settings({ site, siteId, live, onMode, onPageInfo, onLive, onToast }: Parts) {
  const [slug, setSlug] = useState(site.page.slug);
  const [title, setTitle] = useState(site.page.shareTitle);
  const [description, setDescription] = useState(site.page.shareDescription);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const check = useAvailability(siteId, slug);
  const { pro, openPaywall } = useBilling();
  const changed = slug !== site.page.slug || title !== site.page.shareTitle || description !== site.page.shareDescription;

  function save() {
    if (slug !== site.page.slug && check.state !== "free") return;
    if (!changed) return onMode(null);
    const next = onPageInfo({ slug, shareTitle: title.trim(), shareDescription: description.trim() });
    if (!next) return;
    onToast(live.slug && slug !== live.slug ? "Saved. The new address goes live when you publish." : "Settings saved");
    onMode(null);
  }

  async function unpublish() {
    setBusy(true);
    const result = await unpublishSiteAction(siteId).catch(() => null);
    setBusy(false);
    if (!result?.ok) return onToast("Couldn’t take it offline. Try again.");
    onLive({ slug: null, site: null, at: null });
    onToast("Your site is offline. Publish again any time.");
    onMode(null);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Title>Site settings</Title>
      <Sub>{live.slug ? "Changes here go live the next time you publish." : "Your page isn’t published yet."}</Sub>

      <Label htmlFor="set-address">Address</Label>
      <AddressField id="set-address" value={slug} onChange={setSlug} check={check} />

      <Label htmlFor="set-title" hint={`${title.length}/${LIMITS.shareTitle}`}>
        Title when shared
      </Label>
      <input
        id="set-title"
        value={title}
        maxLength={LIMITS.shareTitle}
        placeholder={site.page.name}
        onChange={(e) => setTitle(e.target.value)}
        className={input}
      />
      <Label htmlFor="set-description" hint={`${description.length}/${LIMITS.shareDescription}`}>
        Description when shared
      </Label>
      <textarea
        id="set-description"
        value={description}
        rows={3}
        maxLength={LIMITS.shareDescription}
        placeholder="One or two sentences about the page, for link previews and search results."
        onChange={(e) => setDescription(e.target.value)}
        className={`${input} resize-none`}
      />
      <h4 className="mt-6 mb-2.5 text-sm font-semibold">How your link looks when shared</h4>
      <LinkPreview
        page={{ ...site.page, shareTitle: title, shareDescription: description }}
        accent={site.theme.colors.accent}
        host={`${window.location.host}/s/${slug || site.page.slug}`}
      />

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={() => onMode(null)} className={ghostButton}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={slug !== site.page.slug && check.state !== "free"}
          className="rounded-full bg-lime px-[18px] py-2.5 font-semibold text-[#0b1a12] disabled:opacity-50"
        >
          Save
        </button>
      </div>

      <div className="mt-6 border-t border-white/8 pt-5">
        <h4 className="mb-1 text-sm font-semibold">“Made with Folio” badge</h4>
        {pro ? (
          <p className="text-[13px] text-ed-muted">Your published page has no badge. You’re on Pro.</p>
        ) : (
          <p className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-ed-muted">
            Free pages show a small badge in the corner.
            <button
              type="button"
              onClick={() => {
                // The paywall's checkout opens over the page, so this dialog closes first.
                onMode(null);
                openPaywall("badge");
              }}
              className={ghostButton}
            >
              Remove the badge
            </button>
          </p>
        )}
      </div>

      {live.slug ? (
        <div className="mt-6 border-t border-white/8 pt-5">
          <h4 className="mb-1 text-sm font-semibold">Unpublish</h4>
          {confirm ? (
            <div role="alertdialog" aria-label="Take your site offline?" className="rounded-xl bg-[#ff9a8a]/6 p-3">
              <p className="mb-3 text-[13px] text-[#ffd2ca]">
                /s/{live.slug} will show “Nothing here yet”, and the address is free for anyone. Your draft stays.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void unpublish()}
                  className="rounded-full bg-[#ff7a6b] px-4 py-2 text-[13px] font-semibold text-[#1a0905] disabled:opacity-50"
                >
                  {busy ? "Taking it offline…" : "Take it offline"}
                </button>
                <button type="button" onClick={() => setConfirm(false)} className={ghostButton}>
                  Keep it live
                </button>
              </div>
            </div>
          ) : (
            <p className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-ed-muted">
              Take the page offline. You can publish again later.
              <button type="button" onClick={() => setConfirm(true)} className={ghostButton}>
                Unpublish
              </button>
            </p>
          )}
        </div>
      ) : null}
    </form>
  );
}

// ---- Parts ---------------------------------------------------------------------------

type Availability = { state: "idle" | "checking" | "free" | "taken" | "invalid"; message: string };

/** Checks the address as it's typed, a moment after typing stops. */
function useAvailability(siteId: string, slug: string): Availability {
  const [result, setResult] = useState<{ slug: string; available: boolean } | null>(null);
  const valid = slugSchema.safeParse(slug);

  useEffect(() => {
    if (!slugSchema.safeParse(slug).success) return;
    let current = true;
    const timer = window.setTimeout(() => {
      void checkSlugAction(siteId, slug)
        .then(({ available }) => current && setResult({ slug, available }))
        .catch(() => current && setResult({ slug, available: false }));
    }, 300);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [siteId, slug]);

  if (!valid.success) return { state: "invalid", message: "Use 3 to 40 letters, numbers and dashes. It can’t start or end with a dash." };
  if (result?.slug !== slug) return { state: "checking", message: "Checking…" };
  return result.available
    ? { state: "free", message: `/s/${slug} is available.` }
    : { state: "taken", message: `/s/${slug} is taken. Try another.` };
}

function AddressField({
  id,
  value,
  onChange,
  check,
  autoFocus,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  check: Availability;
  autoFocus?: boolean;
}) {
  return (
    <>
      <div className="flex overflow-hidden rounded-xl border border-white/14 bg-black/30 focus-within:border-lime/60">
        <span className="flex items-center border-r border-white/8 px-3 text-ed-muted">/s/</span>
        <input
          id={id}
          autoFocus={autoFocus}
          value={value}
          aria-label={id ? undefined : "Your link name"}
          aria-describedby="address-help"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onChange(toSlug(e.target.value))}
          className="min-w-0 flex-1 bg-transparent px-3 py-[11px] text-ed-ink outline-none"
        />
      </div>
      <p
        id="address-help"
        aria-live="polite"
        className={`mt-2 text-[12.5px] ${check.state === "free" ? "text-[#47e07b]" : check.state === "checking" ? "text-ed-muted" : "text-[#ff7a6b]"}`}
      >
        {check.message}
      </p>
    </>
  );
}

function LinkPreview({ page, accent, host }: { page: PageInfo; accent: string; host: string }) {
  return (
    <div className="max-w-[420px] overflow-hidden rounded-[14px] bg-white text-[#111]">
      <div className="flex aspect-[1200/630] flex-col justify-end gap-1 p-[22px]" style={{ background: accent, color: onAccent(accent) }}>
        <b className="font-serif text-[30px] leading-none font-medium tracking-[-0.02em]">{page.name}</b>
      </div>
      <div className="border-t border-[#e5e7e4] bg-[#f5f6f4] px-3.5 py-2.5 text-[13.5px]">
        <b className="block truncate">{page.shareTitle || page.name}</b>
        {page.shareDescription ? <span className="line-clamp-2 text-[#444]">{page.shareDescription}</span> : null}
        <small className="block text-[#666]">{host}</small>
      </div>
    </div>
  );
}

const input =
  "w-full min-w-0 flex-1 rounded-xl border border-white/14 bg-black/30 px-[13px] py-[11px] text-ed-ink outline-none placeholder:text-ed-muted/70 focus:border-lime/60";
const ghostButton =
  "inline-flex items-center justify-center rounded-full border border-white/14 bg-white/4 px-4 py-2 text-[13.5px] font-medium whitespace-nowrap text-ed-ink no-underline hover:border-lime/50";

function Title({ children }: { children: ReactNode }) {
  return (
    <h2 id="publish-title" className="mb-1.5 pr-10 font-serif text-[34px] leading-tight font-normal tracking-[-0.015em]">
      {children}
    </h2>
  );
}

function Sub({ children }: { children: ReactNode }) {
  return <p className="mb-5 text-ed-muted">{children}</p>;
}

function Label({ htmlFor, hint, children }: { htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mt-4 mb-1.5 flex justify-between text-[13px] font-medium first-of-type:mt-0">
      {children}
      {hint ? <span className="font-normal text-ed-muted">{hint}</span> : null}
    </label>
  );
}
