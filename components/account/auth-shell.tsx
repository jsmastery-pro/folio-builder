import Link from "next/link";
import type { ReactNode } from "react";

import { Logo, Stars, Vortex, VortexDefs } from "@/components/landing/atmosphere";

/**
 * The landing page's night sky, full height, for sign-in, sign-up and the
 * account pages around them.
 */
export function AuthShell({ children, navEnd }: { children: ReactNode; navEnd?: ReactNode }) {
  return (
    <div className="night flex min-h-dvh flex-col">
      <VortexDefs />
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <Vortex className="-top-[18%] -right-[12%] h-[120%] w-[78%] opacity-80 max-[900px]:-right-1/2 max-[900px]:w-[140%]" />
        <Stars count={60} />
        <div className="moon top-[110px] right-[18%] max-[900px]:top-[80px] max-[900px]:right-6 max-[900px]:size-7" />
      </div>
      <div className="relative z-[2] mx-auto flex w-full max-w-[1140px] items-center px-7 py-[22px] max-[900px]:px-5">
        <Link href="/" aria-label="Folio home">
          <Logo />
        </Link>
        {navEnd ? <div className="ml-auto flex items-center">{navEnd}</div> : null}
      </div>
      <main className="relative z-[2] flex flex-1 flex-col items-center justify-center px-5 pt-4 pb-20">
        {children}
      </main>
    </div>
  );
}
