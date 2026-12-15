import { AuthShell } from "@/components/account/auth-shell";

export default function Loading() {
  return (
    <AuthShell>
      <p className="m-0 text-[15px] text-moon/70" role="status">
        Loading your account…
      </p>
    </AuthShell>
  );
}
