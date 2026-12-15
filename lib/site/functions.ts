import { z } from "zod";

import { sanitize, type SanitizeOptions } from "./sanitize";
import {
  LIMITS,
  pageInfoSchema,
  sectionIdSchema,
  sectionSchema,
  siteSchema,
  themeSchema,
  type Section,
  type Site,
} from "./types";

/**
 * The only way to change a site, for the editor and the AI alike. Each function is
 * pure: it validates its input, cleans any HTML with `sanitize()`, and returns the
 * new site with an undo entry. The undo entry is itself a change, so it's small,
 * can be stored, and is applied with `applyChange` like any other change.
 */

const sectionInput = z.object({
  id: sectionIdSchema.optional(),
  name: sectionSchema.shape.name,
  html: sectionSchema.shape.html,
  hidden: z.boolean().optional(),
});

const themeInput = z.object({
  colors: themeSchema.shape.colors.partial().optional(),
  fonts: themeSchema.shape.fonts.partial().optional(),
  corners: themeSchema.shape.corners.optional(),
  mode: themeSchema.shape.mode.optional(),
});

const updateSectionChange = z.object({
  type: z.literal("updateSection"),
  id: sectionIdSchema,
  name: sectionSchema.shape.name.optional(),
  html: sectionSchema.shape.html.optional(),
});
const insertSectionChange = z.object({
  type: z.literal("insertSection"),
  /** Where to put it; the end when left out. */
  index: z.number().int().min(0).optional(),
  section: sectionInput,
});
const removeSectionChange = z.object({ type: z.literal("removeSection"), id: sectionIdSchema });
const moveSectionChange = z.object({
  type: z.literal("moveSection"),
  id: sectionIdSchema,
  toIndex: z.number().int().min(0),
});
const setSectionHiddenChange = z.object({
  type: z.literal("setSectionHidden"),
  id: sectionIdSchema,
  hidden: z.boolean(),
});
const setThemeChange = z.object({ type: z.literal("setTheme"), theme: themeInput });
const setPageInfoChange = z.object({ type: z.literal("setPageInfo"), page: pageInfoSchema.partial() });

/** Every change, as data. The AI's tools and the editor's actions both produce these. */
export const siteChangeSchema = z.discriminatedUnion("type", [
  updateSectionChange,
  insertSectionChange,
  removeSectionChange,
  moveSectionChange,
  setSectionHiddenChange,
  setThemeChange,
  setPageInfoChange,
]);

export type SiteChange = z.infer<typeof siteChangeSchema>;
type ChangeOf<T extends SiteChange["type"]> = Extract<SiteChange, { type: T }>;
type Input<T extends SiteChange["type"]> = Omit<ChangeOf<T>, "type">;

export type SiteResult = {
  site: Site;
  /** Applying this with `applyChange` restores the site as it was. */
  undo: SiteChange;
  /** A short description for change cards and the undo button, like "Edited About". */
  label: string;
};

/** A change that can't be applied. The message is safe to show to users and the AI. */
export class SiteError extends Error {
  override name = "SiteError";
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path.length ? ` (${issue.path.join(".")})` : "";
    throw new SiteError(`${issue?.message ?? "Invalid change"}${where}`);
  }
  return result.data;
}

function findIndex(site: Site, id: string): number {
  const index = site.sections.findIndex((section) => section.id === id);
  if (index === -1) throw new SiteError(`There's no section with id "${id}".`);
  return index;
}

/** A new random section id. */
export function newSectionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => (b % 36).toString(36)).join("");
}

export function updateSection(
  site: Site,
  input: Input<"updateSection">,
  options?: SanitizeOptions,
): SiteResult {
  const { id, name, html } = parse(updateSectionChange.omit({ type: true }), input);
  const index = findIndex(site, id);
  const before = site.sections[index];
  const after: Section = {
    ...before,
    ...(name !== undefined && { name }),
    ...(html !== undefined && { html: sanitize(html, options) }),
  };
  const sections = site.sections.with(index, after);
  return {
    site: { ...site, sections },
    undo: { type: "updateSection", id, name: before.name, html: before.html },
    label: `Edited ${after.name}`,
  };
}

export function insertSection(
  site: Site,
  input: Input<"insertSection">,
  options?: SanitizeOptions,
): SiteResult {
  const { index, section } = parse(insertSectionChange.omit({ type: true }), input);
  if (site.sections.length >= LIMITS.sections) {
    throw new SiteError(`A site can have at most ${LIMITS.sections} sections.`);
  }
  const id = section.id ?? newSectionId();
  if (site.sections.some((s) => s.id === id)) {
    throw new SiteError(`A section with id "${id}" already exists.`);
  }
  const at = Math.min(index ?? site.sections.length, site.sections.length);
  const added: Section = {
    id,
    name: section.name,
    html: sanitize(section.html, options),
    hidden: section.hidden ?? false,
  };
  const sections = site.sections.toSpliced(at, 0, added);
  return {
    site: { ...site, sections },
    undo: { type: "removeSection", id },
    label: `Added ${added.name}`,
  };
}

export function removeSection(site: Site, input: Input<"removeSection">): SiteResult {
  const { id } = parse(removeSectionChange.omit({ type: true }), input);
  const index = findIndex(site, id);
  const removed = site.sections[index];
  return {
    site: { ...site, sections: site.sections.toSpliced(index, 1) },
    undo: { type: "insertSection", index, section: removed },
    label: `Removed ${removed.name}`,
  };
}

export function moveSection(site: Site, input: Input<"moveSection">): SiteResult {
  const { id, toIndex } = parse(moveSectionChange.omit({ type: true }), input);
  const from = findIndex(site, id);
  const to = Math.min(toIndex, site.sections.length - 1);
  const moved = site.sections[from];
  const sections = site.sections.toSpliced(from, 1).toSpliced(to, 0, moved);
  return {
    site: { ...site, sections },
    undo: { type: "moveSection", id, toIndex: from },
    label: `Moved ${moved.name}`,
  };
}

export function setSectionHidden(site: Site, input: Input<"setSectionHidden">): SiteResult {
  const { id, hidden } = parse(setSectionHiddenChange.omit({ type: true }), input);
  const index = findIndex(site, id);
  const before = site.sections[index];
  const sections = site.sections.with(index, { ...before, hidden });
  return {
    site: { ...site, sections },
    undo: { type: "setSectionHidden", id, hidden: before.hidden },
    label: `${hidden ? "Hid" : "Showed"} ${before.name}`,
  };
}

export function setTheme(site: Site, input: Input<"setTheme">): SiteResult {
  const { theme: patch } = parse(setThemeChange.omit({ type: true }), input);
  const theme = parse(themeSchema, {
    colors: { ...site.theme.colors, ...patch.colors },
    fonts: { ...site.theme.fonts, ...patch.fonts },
    corners: patch.corners ?? site.theme.corners,
    mode: patch.mode ?? site.theme.mode,
  });
  return {
    site: { ...site, theme },
    undo: { type: "setTheme", theme: site.theme },
    label: "Changed the look",
  };
}

export function setPageInfo(site: Site, input: Input<"setPageInfo">): SiteResult {
  const { page: patch } = parse(setPageInfoChange.omit({ type: true }), input);
  const page = parse(pageInfoSchema, { ...site.page, ...patch });
  return {
    site: { ...site, page },
    undo: { type: "setPageInfo", page: site.page },
    label: "Changed the page details",
  };
}

/** Applies any change. The one entry point for the editor, the AI and undo. */
export function applyChange(site: Site, change: unknown, options?: SanitizeOptions): SiteResult {
  const parsed = parse(siteChangeSchema, change);
  switch (parsed.type) {
    case "updateSection":
      return updateSection(site, parsed, options);
    case "insertSection":
      return insertSection(site, parsed, options);
    case "removeSection":
      return removeSection(site, parsed);
    case "moveSection":
      return moveSection(site, parsed);
    case "setSectionHidden":
      return setSectionHidden(site, parsed);
    case "setTheme":
      return setTheme(site, parsed);
    case "setPageInfo":
      return setPageInfo(site, parsed);
  }
}

/**
 * The changes that turn one site into another, made only of the site functions'
 * own changes. Undo after a reload uses it to step back to a saved version, so
 * even that goes through the same functions as every other edit.
 */
export function changesBetween(from: Site, to: Site): SiteChange[] {
  const changes: SiteChange[] = [];
  const target = new Map(to.sections.map((s) => [s.id, s]));
  const order: string[] = [];

  for (const section of from.sections) {
    const next = target.get(section.id);
    if (!next) {
      changes.push({ type: "removeSection", id: section.id });
      continue;
    }
    order.push(section.id);
    if (next.name !== section.name || next.html !== section.html) {
      changes.push({ type: "updateSection", id: section.id, name: next.name, html: next.html });
    }
    if (next.hidden !== section.hidden) changes.push({ type: "setSectionHidden", id: section.id, hidden: next.hidden });
  }

  to.sections.forEach((section, index) => {
    const at = order.indexOf(section.id);
    if (at === -1) {
      changes.push({ type: "insertSection", index, section });
      order.splice(index, 0, section.id);
    } else if (at !== index) {
      changes.push({ type: "moveSection", id: section.id, toIndex: index });
      order.splice(at, 1);
      order.splice(index, 0, section.id);
    }
  });

  if (JSON.stringify(from.theme) !== JSON.stringify(to.theme)) changes.push({ type: "setTheme", theme: to.theme });
  if (JSON.stringify(from.page) !== JSON.stringify(to.page)) changes.push({ type: "setPageInfo", page: to.page });
  return changes;
}

/**
 * Checks a whole site from outside (the database, an import) and cleans every
 * section, so nothing unchecked reaches the renderer.
 */
export function parseSite(value: unknown, options?: SanitizeOptions): Site {
  const site = parse(siteSchema, value);
  return {
    ...site,
    sections: site.sections.map((section) => ({ ...section, html: sanitize(section.html, options) })),
  };
}
