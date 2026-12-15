import { UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";

import { AuthShell } from "@/components/account/auth-shell";
import { PortfolioComing } from "@/components/account/portfolio-coming";

export const metadata: Metadata = { title: "Your portfolio is coming" };

export default async function NewPortfolioPage() {
  await auth.protect();

  return (
    <AuthShell navEnd={<UserButton />}>
      <PortfolioComing />
    </AuthShell>
  );
}
