import { notFound } from "next/navigation";

import { ErrorButtons } from "./error-buttons";

/** Dev only: buttons that send a test error from the browser and from the server. */
export default function DevErrorsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="mx-auto max-w-lg p-10 font-sans">
      <h1 className="mb-2 text-2xl font-semibold">Error tracking test</h1>
      <p className="mb-6 text-sm opacity-70">Each button sends one test error to PostHog.</p>
      <ErrorButtons />
    </main>
  );
}
