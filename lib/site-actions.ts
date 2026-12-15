"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { simulation } from "@/lib/analytics/events";
import { captureServerError, requestPersonaType, trackServer } from "@/lib/analytics/server";
import { isSlugAvailable, publishSite, unpublishSite } from "@/lib/publishing";
import { createSite, deleteSite } from "@/lib/sites";

const ID = /^[a-z0-9]{6,40}$/;

/** Saves a new site for the signed-in user, from the page the editor opened with. */
export async function createSiteAction(draft: unknown): Promise<{ id: string; revision: number } | { error: string }> {
  const { userId } = await auth.protect();
  try {
    return await createSite(userId, draft);
  } catch (error) {
    await captureServerError(error, { distinctId: userId, simulation: simulation(null, await requestPersonaType()), properties: { where: "site_create" } });
    return { error: "Your site couldn’t be saved." };
  }
}

/** Deletes one of the signed-in user's sites. */
export async function deleteSiteAction(id: string): Promise<{ ok: boolean }> {
  const { userId } = await auth.protect();
  if (typeof id !== "string" || !ID.test(id)) return { ok: false };
  const ok = await deleteSite(userId, id);
  revalidatePath("/dashboard");
  return { ok };
}

export type PublishActionResult = { ok: true; slug: string; publishedAt: string; firstPublish: boolean } | { ok: false; error: string };

/** Publishes the editor's current page at its address. */
export async function publishSiteAction(id: string, draft: unknown): Promise<PublishActionResult> {
  const { userId } = await auth.protect();
  if (typeof id !== "string" || !ID.test(id)) return { ok: false, error: "There’s no site here." };
  try {
    const result = await publishSite(userId, id, draft);
    if (!result.ok) return { ok: false, error: result.message };
    const personaType = await requestPersonaType();
    after(async () => {
      const user = await currentUser().catch(() => null);
      await trackServer(
        "site_published",
        { site_id: id, first_publish: result.firstPublish },
        { distinctId: userId, simulation: simulation(user?.primaryEmailAddress?.emailAddress, personaType) },
      );
    });
    // No revalidatePath here: in a server action it re-renders the page the editor is on, and
    // after a first build (the address went from /editor/new to /editor/<id> without a
    // navigation) that remounts the whole editor, closing the "Your site is live" dialog and
    // clearing the chat. The dashboard renders per request, so it's fresh on the next visit.
    return { ok: true, slug: result.slug, publishedAt: result.publishedAt.toISOString(), firstPublish: result.firstPublish };
  } catch (error) {
    await captureServerError(error, { distinctId: userId, simulation: simulation(null, await requestPersonaType()), properties: { where: "site_publish", site_id: id } });
    return { ok: false, error: "Publishing failed. Try again." };
  }
}

/** Takes the site offline. */
export async function unpublishSiteAction(id: string): Promise<{ ok: boolean }> {
  const { userId } = await auth.protect();
  if (typeof id !== "string" || !ID.test(id)) return { ok: false };
  // No revalidatePath, for the same reason as publishing.
  const ok = await unpublishSite(userId, id);
  return { ok };
}

/** Whether an address is free for this site. */
export async function checkSlugAction(id: string, slug: string): Promise<{ available: boolean }> {
  await auth.protect();
  if (typeof id !== "string" || !ID.test(id) || typeof slug !== "string") return { available: false };
  return { available: await isSlugAvailable(id, slug) };
}
