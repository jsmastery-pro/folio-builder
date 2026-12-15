import Link from "next/link";

import { BoltIcon, CodeIcon, DevicesIcon } from "@/components/ui/icons";

import { Logo, Stars, Vortex } from "./atmosphere";

export function FinalCta() {
  return (
    <footer className="night pt-[120px] text-center">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <Vortex className="-top-[10%] left-1/2 h-[130%] w-[120%] -translate-x-1/2 opacity-70" />
        <Stars count={60} />
        <div className="moon top-[90px] right-[24%]" />
      </div>
      <div className="mx-auto max-w-[1140px] px-7 max-[900px]:px-5">
        <span className="relative z-[2] flex items-center justify-center gap-3 text-[13px] font-semibold tracking-[0.02em] text-lime before:h-px before:w-10 before:bg-lime/40 after:h-px after:w-10 after:bg-lime/40">
          Ready when you are
        </span>
        <h2 className="relative z-[2] mx-auto mt-4 mb-[18px] max-w-[12em] font-serif text-[clamp(42px,6vw,78px)] leading-[1.02] font-normal tracking-[-0.018em]">
          Your next interviewer will <em className="text-leaf italic">look you up.</em>
        </h2>
        <p className="relative z-[2] mt-0 mb-[30px] text-moon/75">
          Give them something worth finding. It takes about five minutes.
        </p>
        <div className="relative z-[2] flex flex-wrap justify-center gap-2.5">
          <Link href="/sign-up" className="pill pill-lime">
            Build my portfolio <span aria-hidden="true">→</span>
          </Link>
          <a href="#features" className="pill pill-ghost">
            See how it works
          </a>
        </div>
        <div className="relative z-[2] mt-[54px] flex flex-wrap justify-center gap-[34px] text-sm text-moon/80">
          <span className="flex items-center gap-2">
            <BoltIcon className="size-4 text-lime" />
            Live in minutes
          </span>
          <span className="flex items-center gap-2">
            <CodeIcon className="size-4 text-lime" />
            No code needed
          </span>
          <span className="flex items-center gap-2">
            <DevicesIcon className="size-4 text-lime" />
            Great on every screen
          </span>
        </div>
        <div className="relative z-[2] mt-[120px] flex flex-wrap items-center gap-5 border-t border-white/8 pt-6 pb-[30px] text-left text-[13px] text-moon/55">
          <Link href="/" aria-label="Folio home" className="text-moon">
            <Logo size={20} />
          </Link>
          <span>© 2026 Folio</span>
          <nav aria-label="Footer" className="ml-auto flex flex-wrap gap-4">
            <a href="#features" className="no-underline hover:text-moon">
              Features
            </a>
            <a href="#pricing" className="no-underline hover:text-moon">
              Pricing
            </a>
            <a href="#faq" className="no-underline hover:text-moon">
              FAQ
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
