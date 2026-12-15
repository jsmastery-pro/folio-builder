import { z } from "zod";

import { FONT_NAMES } from "./fonts";

/**
 * The site format. A site is an ordered list of sections (each a name and its
 * HTML), a theme and page info. Section HTML uses Tailwind classes and the theme
 * through classes like `bg-accent`, `text-fg` and `font-display` (see css.ts).
 */

export const LIMITS = {
  sections: 24,
  sectionHtml: 40_000,
  sectionName: 40,
  pageName: 80,
  shareTitle: 70,
  shareDescription: 200,
} as const;

const hex = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, "Colors are six-digit hex values, like #1d7a42.")
  .transform((value) => value.toLowerCase());

export const sectionIdSchema = z
  .string()
  .regex(/^[a-z0-9]{6,24}$/, "Section ids are 6 to 24 lowercase letters and digits.");

export const sectionSchema = z.object({
  id: sectionIdSchema,
  name: z.string().trim().min(1).max(LIMITS.sectionName),
  html: z.string().max(LIMITS.sectionHtml),
  hidden: z.boolean(),
});

export const themeSchema = z.object({
  colors: z.object({
    accent: hex,
    bg: hex,
    surface: hex,
    fg: hex,
    muted: hex,
    line: hex,
  }),
  fonts: z.object({
    display: z.enum(FONT_NAMES),
    body: z.enum(FONT_NAMES),
  }),
  corners: z.enum(["sharp", "soft", "round"]),
  mode: z.enum(["light", "dark"]),
});

export const slugSchema = z
  .string()
  .regex(
    /^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/,
    "Addresses are 3 to 40 lowercase letters, digits and dashes, and don't start or end with a dash.",
  );

export const pageInfoSchema = z.object({
  name: z.string().trim().min(1).max(LIMITS.pageName),
  slug: slugSchema,
  shareTitle: z.string().trim().max(LIMITS.shareTitle),
  shareDescription: z.string().trim().max(LIMITS.shareDescription),
});

export const siteSchema = z.object({
  sections: z.array(sectionSchema).max(LIMITS.sections),
  theme: themeSchema,
  page: pageInfoSchema,
});

export type Section = z.infer<typeof sectionSchema>;
export type Theme = z.infer<typeof themeSchema>;
export type PageInfo = z.infer<typeof pageInfoSchema>;
export type Site = z.infer<typeof siteSchema>;
