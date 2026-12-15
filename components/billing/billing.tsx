"use client";

import { useClerk } from "@clerk/nextjs";
import { CheckoutButton } from "@clerk/nextjs/experimental";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { track } from "@/lib/analytics/client";
import type { PaywallReason } from "@/lib/analytics/events";
import { refreshPlanAction } from "@/lib/billing-actions";
import { AI_EDIT_LIMIT, FREE_STATS_DAYS, type AiEdits } from "@/lib/plans";

type Billing = {
  pro: boolean;
  /** This month's AI edits; null on pages that don't show them. */
  edits: AiEdits | null;
  setEditsLeft: (left: number, limit: number | null) => void;
  /** Shows the paywall (and sends `paywall_shown`). Does nothing for Pro users. */
  openPaywall: (reason: PaywallReason) => void;
};

const BillingContext = createContext<Billing | null>(null);

export function useBilling(): Billing {
  const billing = useContext(BillingContext);
  if (!billing) throw new Error("useBilling needs a <BillingProvider>.");
  return billing;
}

type Props = {
  /** From the server: `has({ plan: "pro" })` on this request. */
  pro: boolean;
  /** The Pro plan's Clerk id for the checkout; null if Clerk has no Pro plan yet. */
  planId: string | null;
  edits?: AiEdits;
  /** The Free plan's AI edits a month, from the `free-ai-allowance` flag. */
  freeLimit: number;
  /** Re-render the server page after upgrading (the dashboard's stats window). */
  refreshOnUpgrade?: boolean;
  children: ReactNode;
};

/** The user's plan on this page, and the paywall that upgrades it. */
export function BillingProvider({ pro: serverPro, planId, edits: serverEdits, freeLimit: serverFreeLimit, refreshOnUpgrade, children }: Props) {
  const router = useRouter();
  const clerk = useClerk();
  const [pro, setPro] = useState(serverPro);
  const [edits, setEdits] = useState<AiEdits | null>(serverEdits ?? null);
  const [paywall, setPaywall] = useState<PaywallReason | null>(null);

  const openPaywall = useCallback(
    (reason: PaywallReason) => {
      if (pro) return;
      track("paywall_shown", { reason });
      setPaywall(reason);
    },
    [pro],
  );
  const setEditsLeft = useCallback(
    (left: number, limit: number | null) => setEdits((e) => (e ? { left, limit: limit ?? e.limit } : e)),
    [],
  );
  // On Free, the latest number the server sent wins: the flag can change while the page is open.
  const freeLimit = !pro && edits ? edits.limit : serverFreeLimit;

  const onUpgraded = useCallback(async () => {
    // The session token carries the plan; get a new one so `has()` sees Pro.
    await clerk.session?.reload().catch(() => {});
    const fresh = await refreshPlanAction().catch(() => null);
    if (fresh) {
      setPro(fresh.pro);
      setEdits((e) => (e ? fresh.edits : e));
    }
    // Clerk's checkout shows its own "Payment was successful"; the page just updates.
    if (refreshOnUpgrade) router.refresh();
  }, [clerk, refreshOnUpgrade, router]);

  const value = useMemo(() => ({ pro, edits, setEditsLeft, openPaywall }), [pro, edits, setEditsLeft, openPaywall]);

  return (
    <BillingContext.Provider value={value}>
      {children}
      {paywall ? (
        <Paywall
          reason={paywall}
          planId={planId}
          freeLimit={freeLimit}
          onClose={() => setPaywall(null)}
          onUpgraded={() => void onUpgraded()}
        />
      ) : null}
    </BillingContext.Provider>
  );
}

function why(reason: PaywallReason, freeLimit: number): string {
  switch (reason) {
    case "ai_limit":
      return `You’ve used all ${freeLimit} AI ${freeLimit === 1 ? "edit" : "edits"} this month. Pro gives you ${AI_EDIT_LIMIT.pro}.`;
    case "badge":
      return "Remove the “Made with Folio” badge from your published page.";
    case "stats":
      return `See every visit since you published, not just the last ${FREE_STATS_DAYS} days.`;
  }
}

/** The upgrade dialog, in the style of the prototype's (docs/prototype/editor.html). */
function Paywall({
  reason,
  planId,
  freeLimit,
  onClose,
  onUpgraded,
}: {
  reason: PaywallReason;
  planId: string | null;
  freeLimit: number;
  onClose: () => void;
  onUpgraded: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [reason]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="paywall-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      className="m-auto max-h-[92vh] w-[min(600px,calc(100vw-32px))] overflow-auto rounded-[22px] border border-white/12 bg-[linear-gradient(180deg,#0e2617,#0a1d11)] p-7 text-[14px] text-ed-ink shadow-[0_40px_90px_-30px_rgb(0_0_0/0.9),0_0_80px_-40px_rgb(71_224_123/0.5)] [color-scheme:dark] backdrop:bg-[rgb(2_8_4/0.62)] backdrop:backdrop-blur-[6px] max-[480px]:p-5"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={() => ref.current?.close()}
        className="absolute top-4 right-4 grid size-8 place-items-center rounded-full bg-white/8 text-sm hover:bg-white/14"
      >
        ✕
      </button>

      <h2 id="paywall-title" className="mb-1.5 pr-10 font-serif text-[34px] leading-tight font-normal tracking-[-0.015em]">
        Upgrade to <em>Pro</em>
      </h2>
      <p className="mb-5 text-[#8ca393]">{why(reason, freeLimit)}</p>

      <div className="grid grid-cols-2 gap-3 max-[640px]:grid-cols-1">
        <Plan name="Free" tag="Current" price="$0" items={[`${freeLimit} AI ${freeLimit === 1 ? "edit" : "edits"} a month`, `${FREE_STATS_DAYS} days of visitor stats`, "Folio badge"]} />
        <Plan
          pro
          name="Pro"
          tag="Most popular"
          price="$9"
          per="a month"
          items={[`${AI_EDIT_LIMIT.pro} AI edits a month`, "Full visitor history, by source", "No badge"]}
        />
      </div>

      <div className="mt-5">
        {planId ? (
          <CheckoutButton
            planId={planId}
            planPeriod="month"
            for="user"
            onSubscriptionComplete={onUpgraded}
            // Clerk's "Continue" after paying would otherwise leave this page. The
            // paywall only renders after a click, so `window` is always there.
            newSubscriptionRedirectUrl={`${window.location.pathname}${window.location.search}`}
          >
            <button
              type="button"
              autoFocus
              onClick={() => {
                track("checkout_started", { source: reason });
                // Clerk's checkout opens on top of the page, so this dialog steps aside.
                ref.current?.close();
              }}
              className="w-full rounded-full bg-lime px-[18px] py-2.5 font-semibold text-[#0b1a12] shadow-[0_10px_30px_-12px_rgb(214_247_107/0.7)]"
            >
              Continue to checkout
            </button>
          </CheckoutButton>
        ) : (
          <p role="alert" className="rounded-xl bg-white/4 px-4 py-3 text-center text-[13px] text-ed-muted">
            Upgrading isn’t available right now. Try again in a little while.
          </p>
        )}
      </div>
      <p className="mt-3 text-center text-xs text-[#8ca393]">Cancel anytime. Editing by hand is always free.</p>
    </dialog>
  );
}

function Plan({ name, tag, price, per, items, pro }: { name: string; tag: string; price: string; per?: string; items: string[]; pro?: boolean }) {
  return (
    <div
      className={`rounded-[18px] border p-[18px] ${
        pro
          ? "border-lime/45 bg-[radial-gradient(80%_60%_at_90%_0%,rgb(47_162_90/0.45),transparent_60%),rgb(20_83_44/0.4)]"
          : "border-white/10 bg-white/2"
      }`}
    >
      <b className="text-[15px]">{name}</b>
      <span className={`ml-1.5 inline-block rounded-full px-[9px] py-0.5 text-[11.5px] ${pro ? "bg-lime text-[#0b1a12]" : "bg-white/8 text-[#bfd3c5]"}`}>
        {tag}
      </span>
      <div className="mt-1.5 mb-2.5 font-serif text-[36px] leading-[1.1]">
        {price}
        {per ? <small className="ml-1 font-sans text-[13px] text-[#8ca393]">{per}</small> : null}
      </div>
      <ul className="m-0 grid list-none gap-[7px] p-0 text-[13.5px] text-[#bfd3c5]">
        {items.map((item) => (
          <li key={item}>
            <span aria-hidden="true" className={`mr-2 ${pro ? "text-lime" : "text-[#47e07b]"}`}>
              ✓
            </span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
