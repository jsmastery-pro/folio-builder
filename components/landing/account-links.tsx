"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";

/** The nav's account links: sign in and sign up, or the dashboard once signed in. */
export function AccountLinks() {
  const { isSignedIn } = useAuth();

  if (isSignedIn) {
    return (
      <Link href="/dashboard" className="pill pill-ghost px-[15px] py-2 text-[13.5px]">
        Your sites
      </Link>
    );
  }
  return (
    <>
      <Link href="/sign-in" className="px-2.5 py-1.5 text-sm text-moon/75 no-underline hover:text-white">
        Log in
      </Link>
      <Link href="/sign-up" className="pill pill-ghost px-[15px] py-2 text-[13.5px]">
        Create your portfolio
      </Link>
    </>
  );
}
