import "server-only";

import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { buildSiteCss } from "@/lib/site/css";
import { parseSite } from "@/lib/site/functions";
import { renderSiteDocument } from "@/lib/site/render";
import { slugSchema, type Site } from "@/lib/site/types";
import { VIEW_COUNTER } from "@/lib/view-counter";

/**
 * Publishing. A site's draft is copied into its published version, which is what
 * /s/<slug> shows; draft edits don't change it until the next publish. The page
 * is rendered to HTML once, here, so serving it is a single read.
 */

export type PublishState = {
  /** The live address, or null when the site isn't published. */
  slug: string | null;
  /** The site as published, to tell whether the draft has changes since. */
  published: Site | null;
  publishedAt: Date | null;
};

export type PublishResult =
  | { ok: true; slug: string; publishedAt: Date; firstPublish: boolean }
  | { ok: false; reason: "not_found" | "taken" | "invalid"; message: string };

const TAKEN = "That address is taken. Try another.";

/** Publishes `draft` (the editor's current site) as the user's site `id`, at the draft's address. */
export async function publishSite(userId: string, id: string, draft: unknown): Promise<PublishResult> {
  let site: Site;
  try {
    site = parseSite(draft);
  } catch {
    return { ok: false, reason: "invalid", message: "This page couldn’t be published. Reload and try again." };
  }
  const row = await db.site.findFirst({ where: { id, userId }, select: { firstPublishedAt: true } });
  if (!row) return { ok: false, reason: "not_found", message: "There’s no site here." };

  const slug = site.page.slug;
  if (await slugTakenByOther(id, slug)) return { ok: false, reason: "taken", message: TAKEN };

  const html = renderSiteDocument(site, { css: await buildSiteCss(site), viewCounter: { script: VIEW_COUNTER, siteId: id } });
  const now = new Date();
  try {
    await db.site.update({
      where: { id },
      data: {
        slug,
        published: site as unknown as Prisma.InputJsonValue,
        publishedHtml: html,
        publishedAt: now,
        firstPublishedAt: row.firstPublishedAt ?? now,
      },
    });
  } catch (error) {
    // Someone claimed the address between the check and the write.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, reason: "taken", message: TAKEN };
    }
    throw error;
  }
  return { ok: true, slug, publishedAt: now, firstPublish: !row.firstPublishedAt };
}

/** Takes the site offline and frees its address. The draft stays. */
export async function unpublishSite(userId: string, id: string): Promise<boolean> {
  const { count } = await db.site.updateMany({
    where: { id, userId },
    data: { slug: null, published: Prisma.DbNull, publishedHtml: null, publishedAt: null },
  });
  return count > 0;
}

/** Whether `slug` is free for the user's site `id` (its own address counts as free). */
export async function isSlugAvailable(id: string, slug: string): Promise<boolean> {
  if (!slugSchema.safeParse(slug).success) return false;
  return !(await slugTakenByOther(id, slug));
}

async function slugTakenByOther(id: string, slug: string): Promise<boolean> {
  const other = await db.site.findUnique({ where: { slug }, select: { id: true } });
  return Boolean(other && other.id !== id);
}

/** The site's publish state, for the editor. */
export async function getPublishState(userId: string, id: string): Promise<PublishState | null> {
  const row = await db.site.findFirst({
    where: { id, userId },
    select: { slug: true, published: true, publishedAt: true },
  });
  if (!row) return null;
  let published: Site | null = null;
  try {
    published = row.published ? parseSite(row.published) : null;
  } catch {
    published = null;
  }
  return { slug: row.slug, published, publishedAt: row.publishedAt };
}

/** The published page for /s/<slug>: its HTML and its owner, or null. */
export async function getPublishedPage(slug: string): Promise<{ html: string; userId: string } | null> {
  if (!slugSchema.safeParse(slug).success) return null;
  const row = await db.site.findUnique({ where: { slug }, select: { publishedHtml: true, userId: true } });
  return row?.publishedHtml ? { html: row.publishedHtml, userId: row.userId } : null;
}
