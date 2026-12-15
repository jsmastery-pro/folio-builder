"use client";

import { PricingTable, useAuth } from "@clerk/nextjs";

import { track } from "@/lib/analytics/client";
import { PRO_PLAN } from "@/lib/plans";

/**
 * Clerk's pricing table. Its plan buttons open Clerk's checkout, so a click on
 * one (signed in, not on Pro yet) is when `checkout_started` is sent.
 */
export function PricingPlans() {
  const { isSignedIn, has } = useAuth();

  return (
    <div
      onClickCapture={(event) => {
        if (!isSignedIn || has?.({ plan: PRO_PLAN })) return;
        const button = (event.target as HTMLElement).closest("button");
        if (button?.classList.contains("cl-pricingTableCardFooterButton")) {
          track("checkout_started", { source: "pricing" });
        }
      }}
    >
      <PricingTable
        newSubscriptionRedirectUrl="/dashboard"
        fallback={<p className="py-16 text-center text-muted">Loading plans…</p>}
      />
    </div>
  );
}
