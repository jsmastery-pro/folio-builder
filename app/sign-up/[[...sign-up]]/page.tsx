import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/account/auth-shell";
import { WaitingPromptNote } from "@/components/account/waiting-prompt-note";

export const metadata: Metadata = { title: "Create your account" };

export default function SignUpPage() {
  return (
    <AuthShell>
      <WaitingPromptNote />
      <Suspense>
        <SignUp />
      </Suspense>
    </AuthShell>
  );
}
