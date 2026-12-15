import "server-only";

import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { parseSite } from "@/lib/site/functions";
import type { Site } from "@/lib/site/types";

/**
 * Sites in the database. Every function takes the signed-in user's id and only
 * ever reads or writes that user's sites; someone else's site looks the same as
 * one that doesn't exist. Every draft is cleaned with parseSite() (which runs
 * sanitize()) before it's written, whatever the browser sent.
 */

/** Versions kept per site, for undo after a reload. */
export const VERSION_LIMIT = 20;

export type SiteSummary = { id: string; name: string; updatedAt: Date; theme: Site["theme"]; slug: string | null };
export type SavedVersion = { id: string; site: Site; createdAt: Date };
export type SavedSite = { id: string; site: Site; revision: number; versions: SavedVersion[] };

/** The user's sites, last edited first. */
export async function listSites(userId: string): Promise<SiteSummary[]> {
  const rows = await db.site.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true, updatedAt: true, draft: true, slug: true },
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    updatedAt: row.updatedAt,
    theme: (row.draft as Site).theme,
    slug: row.slug,
  }));
}

/** One site with its versions, newest first; null when it isn't theirs or doesn't exist. */
export async function getSite(userId: string, id: string): Promise<SavedSite | null> {
  const row = await db.site.findFirst({
    where: { id, userId },
    include: { versions: { orderBy: { createdAt: "desc" }, take: VERSION_LIMIT } },
  });
  if (!row) return null;
  return {
    id: row.id,
    site: parseSite(row.draft),
    revision: row.revision,
    versions: row.versions.flatMap((v) => {
      // A version that no longer passes the checks is skipped, not shown.
      try {
        return [{ id: v.id, site: parseSite(v.snapshot), createdAt: v.createdAt }];
      } catch {
        return [];
      }
    }),
  };
}

export async function createSite(userId: string, draft: unknown): Promise<{ id: string; revision: number }> {
  const site = parseSite(draft);
  const row = await db.site.create({
    data: { userId, name: site.page.name, draft: json(site) },
    select: { id: true, revision: true },
  });
  return row;
}

export type SaveInput = {
  draft: unknown;
  /** The revision the browser's copy started from. */
  baseRevision: number;
  /** Keep the draft as it was before this save as a version (the save has real edits, not only undos). */
  addVersion: boolean;
  /** Versions undo has stepped back past. */
  removeVersions: string[];
};

export type SaveResult = { ok: true; revision: number } | { ok: false; reason: "not_found" | "conflict" };

export async function saveSite(userId: string, id: string, input: SaveInput): Promise<SaveResult> {
  const site = parseSite(input.draft);
  return db.$transaction(async (tx) => {
    const current = await tx.site.findFirst({ where: { id, userId }, select: { draft: true, revision: true } });
    if (!current) return { ok: false, reason: "not_found" } as const;
    if (current.revision !== input.baseRevision) return { ok: false, reason: "conflict" } as const;

    const updated = await tx.site.updateMany({
      where: { id, userId, revision: input.baseRevision },
      data: { draft: json(site), name: site.page.name, revision: { increment: 1 } },
    });
    if (updated.count === 0) return { ok: false, reason: "conflict" } as const;

    if (input.removeVersions.length) {
      await tx.siteVersion.deleteMany({ where: { siteId: id, id: { in: input.removeVersions } } });
    }
    if (input.addVersion) {
      await tx.siteVersion.create({ data: { siteId: id, snapshot: current.draft ?? Prisma.JsonNull } });
      const old = await tx.siteVersion.findMany({
        where: { siteId: id },
        orderBy: { createdAt: "desc" },
        skip: VERSION_LIMIT,
        select: { id: true },
      });
      if (old.length) await tx.siteVersion.deleteMany({ where: { id: { in: old.map((v) => v.id) } } });
    }
    return { ok: true, revision: input.baseRevision + 1 } as const;
  });
}

/** Deletes a site and its versions; false when it isn't theirs or doesn't exist. */
export async function deleteSite(userId: string, id: string): Promise<boolean> {
  const { count } = await db.site.deleteMany({ where: { id, userId } });
  return count > 0;
}

function json(site: Site): Prisma.InputJsonValue {
  return site as unknown as Prisma.InputJsonValue;
}

/** True when the site exists and belongs to the user. */
export async function ownsSite(userId: string, id: string): Promise<boolean> {
  return (await db.site.count({ where: { id, userId } })) > 0;
}
