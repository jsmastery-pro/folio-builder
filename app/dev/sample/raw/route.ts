import { connection } from "next/server";

import { renderSampleDocument } from "@/lib/site/sample-document";

/** Dev only: the sample portfolio as a page of its own, like a published portfolio. */
export async function GET() {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  await connection();
  return new Response(await renderSampleDocument(), {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
