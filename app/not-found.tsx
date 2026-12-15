import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/components/account/auth-shell";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <AuthShell>
      <div className="max-w-[560px] text-center">
        <p className="m-0 text-sm font-semibold text-leaf/80">404</p>
        <h1 className="mt-3 mb-4 font-serif text-[clamp(36px,5vw,56px)] leading-[1.04] font-normal tracking-[-0.018em]">
          This page doesn’t exist.
        </h1>
        <p className="mx-auto m-0 max-w-[30em] text-[17px] text-moon/78">
          The link may be wrong, or the site was deleted. Your own sites are all on your dashboard.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/dashboard" className="pill pill-lime">
            Your sites
          </Link>
          <Link href="/" className="pill pill-ghost">
            Folio home
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
