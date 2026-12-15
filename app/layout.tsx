import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Geist, Newsreader } from "next/font/google";

import { AnalyticsIdentity } from "@/components/account/analytics-identity";
import { clerkAppearance } from "@/lib/clerk-appearance";

import "./globals.css";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: {
    default: "Folio · Turn your resume into a portfolio",
    template: "%s · Folio",
  },
  description:
    "Paste your resume, add your GitHub, and get a designed portfolio in minutes. Change anything by asking or by editing it yourself, then share one link everywhere.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${newsreader.variable}`}
    >
      <body>
        <ClerkProvider
          appearance={clerkAppearance}
          signInFallbackRedirectUrl="/dashboard"
          signUpForceRedirectUrl="/new"
          afterSignOutUrl="/"
        >
          <AnalyticsIdentity />
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
