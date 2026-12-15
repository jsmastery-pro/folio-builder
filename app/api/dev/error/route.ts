import { notFound } from "next/navigation";
import { connection } from "next/server";

/** Dev only: throws so we can check that server errors reach PostHog error tracking. */
export async function GET() {
  if (process.env.NODE_ENV === "production") notFound();
  // Render per request, so the error happens at request time and not during prerendering.
  await connection();
  throw new Error("Folio test error from the server");
}
