import type { Metadata } from "next";
import Link from "next/link";

import { PricingPlans } from "@/components/billing/pricing-plans";
import { AccountLinks } from "@/components/landing/account-links";
import { Logo, Stars } from "@/components/landing/atmosphere";
import { publicFreeAiAllowance } from "@/lib/billing";
import { AI_EDIT_LIMIT, FREE_STATS_DAYS } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Build and publish for free. Upgrade to Pro for more AI edits, your full visitor history and no badge.",
};

/** Plans and checkout, from Clerk Billing. Public: signing in happens when you pick a plan. */
export default async function PricingPage() {
  const freeLimit = await publicFreeAiAllowance();
  return (
    <>
      <header className="night pb-16">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <Stars count={40} />
        </div>
        <div className="mx-auto max-w-[1140px] px-7 max-[900px]:px-5">
          <nav aria-label="Main" className="relative z-[2] flex items-center gap-7 py-[22px]">
            <Link href="/" aria-label="Folio home">
              <Logo />
            </Link>
            <div className="ml-auto flex items-center gap-1.5">
              <AccountLinks />
            </div>
          </nav>
          <div className="relative z-[2] mx-auto max-w-[720px] pt-12 text-center max-[900px]:pt-6">
            <h1 className="mb-4 font-serif text-[clamp(38px,5vw,62px)] leading-[1.04] font-normal tracking-[-0.016em]">
              Free to start. <em className="text-leaf italic">Pro when it counts.</em>
            </h1>
            <p className="m-0 text-[17px] text-moon/78">
              Free gives you {freeLimit} AI {freeLimit === 1 ? "edit" : "edits"} a month and {FREE_STATS_DAYS} days of visitor stats. Pro gives
              you {AI_EDIT_LIMIT.pro} AI edits, your full visitor history by source, and no “Made with Folio” badge.
              Editing by hand is always free.
            </p>
          </div>
        </div>
      </header>
      <main className="bg-[linear-gradient(180deg,var(--color-mint)_0%,#EAF3E8_60%,#DDEEDC_100%)] px-7 pt-14 pb-28 max-[900px]:px-5">
        <div className="mx-auto max-w-[900px]">
          <PricingPlans />
          <p className="mt-8 text-center text-sm text-muted">
            Cancel anytime. Your page stays live on Free, with the badge back.
          </p>
        </div>
      </main>
    </>
  );
}
