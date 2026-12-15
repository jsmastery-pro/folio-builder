import { UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";

import { BillingProvider } from "@/components/billing/billing";
import { SiteCard } from "@/components/dashboard/site-card";
import { WaitingPromptRedirect } from "@/components/dashboard/waiting-prompt-redirect";
import { FONTS } from "@/lib/site/fonts";
import { appEnvironment } from "@/lib/analytics/events";
import { freeAiAllowance, getProPlanId, noteSubscription } from "@/lib/billing";
import { AI_EDIT_LIMIT, FREE_STATS_DAYS, PRO_PLAN } from "@/lib/plans";
import { getViewStats } from "@/lib/site-stats";
import { listSites } from "@/lib/sites";

export const metadata: Metadata = { title: "Your sites" };

export default async function DashboardPage() {
  const { userId, has } = await auth.protect();
  const pro = has({ plan: PRO_PLAN });
  await noteSubscription(userId, pro);
  const statsDays = pro ? null : FREE_STATS_DAYS;
  const [sites, planId, freeLimit] = await Promise.all([
    listSites(userId),
    getProPlanId(),
    pro ? AI_EDIT_LIMIT.free : freeAiAllowance(userId),
  ]);
  // Not awaited: each card shows its views when PostHog answers.
  const stats = getViewStats(sites.map((s) => s.id).sort(), appEnvironment(), statsDays);

  return (
    <BillingProvider pro={pro} planId={planId} freeLimit={freeLimit} refreshOnUpgrade>
      <div className="min-h-dvh bg-ed-bg text-[13.5px] leading-[1.45] text-ed-ink [color-scheme:dark]">
        <WaitingPromptRedirect />
        <header className="flex h-14 items-center gap-3 border-b border-white/8 bg-[linear-gradient(180deg,#030c06,#071a0e)] px-5 max-[640px]:px-3">
          <Link href="/" aria-label="Folio home" title="Folio home" className="flex flex-none">
            <i className="folio-mark" />
          </Link>
          <nav aria-label="App" className="border-l border-white/13 pl-3">
            <Link href="/dashboard" aria-current="page" className="font-semibold text-ed-ink no-underline">
              Your sites
            </Link>
          </nav>
          <span className="flex-1" />
          {pro ? (
            <span className="rounded-full border border-lime/40 px-2.5 py-[3px] text-xs font-semibold text-lime">Pro</span>
          ) : (
            <Link href="/pricing" className="text-[13px] font-medium text-ed-muted no-underline hover:text-ed-ink">
              Upgrade
            </Link>
          )}
          <Link
            href="/new"
            className="inline-flex items-center gap-1.5 rounded-full bg-lime px-4 py-[7px] font-semibold text-ink no-underline hover:brightness-105"
          >
            <span aria-hidden="true">+</span> New site
          </Link>
          <UserButton />
        </header>

        <main className="mx-auto w-full max-w-[1140px] px-7 pt-12 pb-24 max-[640px]:px-4 max-[640px]:pt-8">
          <h1 className="m-0 font-serif text-[clamp(32px,4vw,44px)] leading-[1.05] font-normal tracking-[-0.015em]">Your sites</h1>

          {sites.length === 0 ? (
            <div className="mt-10 rounded-[18px] border border-dashed border-white/15 bg-white/[0.02] px-6 py-14 text-center">
              <h2 className="m-0 text-lg font-semibold">No sites yet</h2>
              <p className="mx-auto mt-2 mb-6 max-w-[30em] text-ed-muted">
                Describe yourself, your product or your business, and Folio designs and writes the first draft.
              </p>
              <Link href="/new" className="inline-flex rounded-full bg-lime px-5 py-2.5 font-semibold text-ink no-underline hover:brightness-105">
                Build your first site
              </Link>
            </div>
          ) : (
            <>
              <p className="mt-2 mb-8 text-ed-muted">
                Drafts save as you edit. Open one to keep going.
              </p>
              <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-5 p-0">
                {sites.map((site) => (
                  <li key={site.id}>
                    <SiteCard
                      id={site.id}
                      name={site.name}
                      edited={editedAgo(site.updatedAt)}
                      editedIso={site.updatedAt.toISOString()}
                      colors={site.theme.colors}
                      serif={FONTS[site.theme.fonts.display]?.kind === "serif"}
                      slug={site.slug}
                      stats={stats}
                      statsDays={statsDays}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </main>
      </div>
    </BillingProvider>
  );
}

/** "2 hours ago", from the server clock at request time. */
function editedAgo(date: Date): string {
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
  }
  return "just now";
}
