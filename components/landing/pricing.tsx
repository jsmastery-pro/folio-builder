import Link from "next/link";

import { BoltIcon, LayersIcon } from "@/components/ui/icons";

function Hills() {
  return (
    <svg
      className="pointer-events-none absolute right-0 bottom-0 left-0 h-[300px] w-full"
      viewBox="0 0 1440 300"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="hills-1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9FD8AC" />
          <stop offset="1" stopColor="#5DB474" />
        </linearGradient>
        <linearGradient id="hills-2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4FA868" />
          <stop offset="1" stopColor="#1F6B39" />
        </linearGradient>
        <linearGradient id="hills-3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2C7F47" />
          <stop offset="1" stopColor="#0E3F20" />
        </linearGradient>
        <filter id="hills-blur">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <path
        d="M0 170 C 160 110, 300 150, 420 120 S 700 60, 860 120 S 1180 90, 1300 130 S 1440 110, 1440 110 V300 H0Z"
        fill="url(#hills-1)"
        opacity=".55"
        filter="url(#hills-blur)"
      />
      <path
        d="M0 210 C 120 160, 260 200, 380 170 S 620 120, 760 180 S 1040 150, 1180 190 S 1380 160, 1440 180 V300 H0Z"
        fill="url(#hills-2)"
        opacity=".85"
      />
      <path d="M0 250 C 180 215, 340 245, 520 230 S 860 200, 1020 240 S 1300 225, 1440 240 V300 H0Z" fill="url(#hills-3)" />
    </svg>
  );
}

export function Pricing() {
  return (
    <section
      id="pricing"
      className="relative overflow-hidden bg-[linear-gradient(180deg,var(--color-mint)_0%,#EAF3E8_60%,#DDEEDC_100%)] pb-[180px]"
    >
      <div className="relative z-[2] mx-auto max-w-[1140px] px-7 pt-24 max-[900px]:px-5">
        <span className="block text-center text-[13px] font-semibold tracking-[0.02em] text-green">Pricing</span>
        <h2 className="mx-auto mt-2.5 mb-3.5 max-w-[15em] text-center font-serif text-[clamp(34px,4.2vw,54px)] leading-[1.06] font-normal tracking-[-0.014em]">
          Free to start. <em className="italic">Pro when it counts.</em>
        </h2>
        <p className="mx-auto max-w-[34em] text-center text-ink2">
          Build and publish for free. Upgrade when you want more AI help and the full picture of who visits.
        </p>

        <div className="relative z-[2] mt-12 grid grid-cols-[repeat(2,minmax(0,330px))] justify-center gap-[18px] max-[900px]:grid-cols-[minmax(0,420px)]">
          <div className="relative flex flex-col gap-1 overflow-hidden rounded-plan border border-line bg-white/86 p-[26px] shadow-[0_30px_60px_-40px_rgba(16,70,34,.5)] backdrop-blur-[6px]">
            <span className="mb-3.5 grid size-9 place-items-center rounded-[11px] bg-tint text-green">
              <LayersIcon className="size-[18px]" />
            </span>
            <h3 className="m-0 font-serif text-[28px] font-medium tracking-[-0.01em]">Free</h3>
            <p className="mt-0 mb-3.5 text-sm text-muted">Everything you need to get a great portfolio live.</p>
            <div className="mb-[18px] font-serif text-[46px] leading-none">
              $0<small className="ml-1 font-sans text-sm text-muted">forever</small>
            </div>
            <ul className="tick-list mt-0 mb-6 grid list-none gap-2.5 p-0 text-sm">
              <li>One portfolio at folio.site/you</li>
              <li>10 AI edits a month</li>
              <li>Unlimited edits by hand</li>
              <li>Visitor stats for the last 7 days</li>
            </ul>
            <Link href="/sign-up" className="pill pill-light mt-auto justify-center">
              Start for free
            </Link>
          </div>

          <div className="relative flex flex-col gap-1 overflow-hidden rounded-plan bg-[radial-gradient(80%_60%_at_90%_0%,#2FA25A_0%,transparent_60%),linear-gradient(180deg,#14532C,#0B3A1E)] p-[26px] text-[#EAF5EC] shadow-[0_0_0_1px_rgba(214,247,107,.18)_inset,0_40px_70px_-30px_rgba(11,58,30,.75)]">
            <span className="absolute top-[22px] right-5 rounded-full bg-lime px-2.5 py-1 text-[11.5px] font-semibold text-ink">
              Most popular
            </span>
            <span className="moon top-[58px] right-[26px] size-6 shadow-[0_0_30px_8px_rgba(240,222,140,.35)]" aria-hidden="true" />
            <span className="mb-3.5 grid size-9 place-items-center rounded-[11px] bg-lime/14 text-lime">
              <BoltIcon className="size-[18px]" />
            </span>
            <h3 className="m-0 font-serif text-[28px] font-medium tracking-[-0.01em]">Pro</h3>
            <p className="mt-0 mb-3.5 text-sm text-[rgb(234_245_236/0.72)]">For when you’re actively job hunting.</p>
            <div className="mb-[18px] font-serif text-[46px] leading-none">
              $9<small className="ml-1 font-sans text-sm text-[rgb(234_245_236/0.7)]">a month</small>
            </div>
            <ul className="tick-list tick-list-pro mt-0 mb-6 grid list-none gap-2.5 p-0 text-sm">
              <li>200 AI edits a month</li>
              <li>Full visitor history, by source</li>
              <li>Remove the “Made with Folio” badge</li>
            </ul>
            <Link href="/pricing" className="pill pill-lime mt-auto justify-center">
              Go Pro <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </div>
      <Hills />
    </section>
  );
}
