import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { renderSampleDocument } from "@/lib/site/sample-document";

export const metadata: Metadata = { title: "Sample portfolio" };

/** Dev only: the hand-written sample portfolio through the real renderer, at two widths. */
export default async function DevSamplePage() {
  if (process.env.NODE_ENV === "production") notFound();
  const document = await renderSampleDocument();

  return (
    <main className="min-h-dvh bg-ed-bg px-6 py-8 text-ed-ink">
      <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="m-0 text-xl font-semibold">Sample portfolio</h1>
        <p className="m-0 text-sm text-ed-muted">
          <code>lib/site/sample.ts</code>, cleaned by <code>sanitize()</code> and rendered by{" "}
          <code>renderSiteDocument()</code>.
        </p>
        <a href="/dev/sample/raw" target="_blank" className="text-sm text-glow underline-offset-4 hover:underline">
          Open on its own
        </a>
      </div>
      <div className="flex flex-wrap items-start gap-6">
        <Frame label="Desktop" width={1200} height={860} document={document} />
        <Frame label="Phone, 390 px" width={390} height={844} document={document} />
      </div>
    </main>
  );
}

function Frame({ label, width, height, document }: { label: string; width: number; height: number; document: string }) {
  return (
    <figure className="m-0">
      <figcaption className="mb-2 text-xs font-medium tracking-wide text-ed-muted uppercase">{label}</figcaption>
      <iframe
        title={`Sample portfolio, ${label.toLowerCase()}`}
        srcDoc={document}
        sandbox=""
        style={{ width, height }}
        className="max-w-full rounded-xl border border-white/10 bg-white"
      />
    </figure>
  );
}
