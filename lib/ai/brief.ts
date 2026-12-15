import "server-only";

import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";

import { PAIRINGS } from "@/lib/site/fonts";
import { ACCENTS, PALETTES } from "@/lib/site/presets";
import { LIMITS, slugSchema, type PageInfo, type Theme } from "@/lib/site/types";

import { MODELS } from "./models";
import { openai, tracing, type AiContext } from "./openai";

const PAIRING_NAMES = PAIRINGS.map((p) => p.name) as [string, ...string[]];

const briefSchema = z.object({
  person: z.object({
    name: z.string().describe("Their full name as they wrote it, or the account name if they gave none."),
    role: z.string().describe("What they do, in a few words."),
    location: z.string().describe("City and country if they said it, otherwise an empty string."),
    summary: z.string().describe("Two or three sentences: who they are and what they're best at, from their own words."),
  }),
  direction: z
    .string()
    .describe("The visual direction as a short English phrase that reads after 'I'm going with', e.g. 'a clean grid of modular cards'."),
  why: z
    .string()
    .describe("Why this direction fits them, one short English clause starting with 'because', addressed to them as 'you'."),
  styleGuide: z
    .string()
    .describe("6 to 10 lines of exact Tailwind class recipes every section must reuse (see the instructions)."),
  theme: z.object({
    pairing: z.enum(PAIRING_NAMES),
    accent: z.string().describe("A six-digit hex accent color."),
    mode: z.enum(["light", "dark"]),
    corners: z.enum(["sharp", "soft", "round"]),
  }),
  page: z.object({
    slug: z.string().describe("Their web address: lowercase name with dashes, 3 to 40 characters, e.g. 'ana-costa'."),
    shareTitle: z.string().describe("Title for link previews, under 60 characters."),
    shareDescription: z.string().describe("One sentence for link previews, under 160 characters."),
  }),
  sections: z
    .array(
      z.object({
        name: z.string().describe("One or two words, unique, e.g. 'Intro', 'Work', 'Contact'."),
        purpose: z.string().describe("What this section does for this person."),
        content: z.string().describe("The facts from their text that go in it. Never invent any."),
      }),
    )
    .describe("3 to 7 sections. The first is the intro, the last is contact."),
});

export type Brief = z.infer<typeof briefSchema>;

const INSTRUCTIONS = `You are the design lead at Folio, which builds one-page portfolios.
Read what the person wrote about themselves and write a design brief for their portfolio.

Facts
- Use only facts they gave. Never invent employers, dates, numbers, clients, awards, links or quotes.
- If they gave no name, use the account name you're given.
- Never guess their gender. When you talk to them, say "you"; never "he", "she" or "her".
- Language: direction and why are always in English (the app talks to them in English). Section names, purpose and content are in the language they wrote in.

Visual direction
- Pick a direction that suits who they are and what they want, and say why.
  Developers: clean, modular, precise. Designers and creatives: big type, bold color, more contrast.
  Students and career changers: friendly, clear, focused on projects and potential.
  Writers, researchers and academics: editorial, serif, calm. Business and consulting: crisp and confident.
- Respect what they ask for ("big type", "dark", "minimal").

Theme
- pairing: one of these font pairings (headline / text):
${PAIRINGS.map((p) => `  ${p.name}: ${p.display} / ${p.body}`).join("\n")}
- accent: one hex color, chosen for this person rather than by habit. These work well: ${ACCENTS.map((a) => `${a.name} ${a.hex}`).join(", ")}. Another strong, saturated color is fine if it fits better. Avoid pale or very dark accents.
  If they name a color or a mood, follow it. Otherwise let their field and tone decide, for example: warm reds, oranges and pinks for creative, playful or people-facing work; greens for data, health, finance and sustainability; violet for design, product and teaching; blue for engineering and infrastructure. Two different people should rarely get the same accent.
- mode: light unless they ask for dark or the direction clearly calls for it.
- corners: sharp, soft or round.

Sections
- 4 to 7 sections (3 for a very short prompt, see below). The first is the intro (with a small nav), the last is contact.
- Choose only sections their facts can fill. Typical ones: Intro, Highlights (2 to 4 big numbers, only if they gave numbers), Work or Projects, Experience, Skills, About, Education, Contact.
- Give every fact one home. A number shown big in one section (the intro headline, a stat card) is not shown big again in another; elsewhere it can appear in a sentence at most. List in each section's content only the facts that belong there.
- If they wrote very little (a few words, no concrete facts), plan exactly 3 sections: Intro, Work, Contact. In Work's content, ask for two or three clearly marked placeholders for what they should add, like [A project you're proud of] and [What it does and who uses it]. Never repeat their words back as content.
- Short, unique names.

Style guide
Write 6 to 10 lines of exact Tailwind class recipes that every section will reuse so the page looks like one design. Use only these color classes: bg-bg, bg-surface, bg-fg, bg-accent, text-fg, text-muted, text-bg, text-accent, text-on-accent, border-line, with opacity like bg-accent/10 if needed. Include:
- container: e.g. "mx-auto max-w-5xl px-6"
- section spacing: e.g. "py-14 md:py-20" (sections stack, so the space between two sections is twice this; keep it under py-24)
- section heading (h2) and a small label above it
- card: e.g. "rounded-2xl border border-line bg-surface p-6"
- primary and secondary buttons
- body text and muted text
Make the recipes match the direction (bigger type and bolder accent use for creative directions, quieter for editorial).

Page
- slug: their name in lowercase with dashes.`;

const FALLBACK_ACCENT = "#3047f0";

/** Writes the design brief: who they are, a direction, the theme and the sections. */
export async function writeBrief(ctx: AiContext, prompt: string, accountName: string): Promise<Brief> {
  const response = await openai().responses.parse(
    {
      model: ctx.draft?.model ?? MODELS.draft,
      reasoning: { effort: "low" },
      instructions: INSTRUCTIONS,
      input: [
        {
          role: "user",
          content: `Account name: ${accountName || "(not given)"}\n\nWhat they wrote:\n<<<\n${prompt}\n>>>`,
        },
      ],
      text: { format: zodTextFormat(briefSchema, "design_brief") },
      ...tracing(ctx, { step: "brief" }),
    },
    { signal: ctx.signal },
  );
  const brief = response.output_parsed;
  if (!brief) throw new Error(`The brief came back empty (status ${response.status}).`);

  // Keep what the rest of the build relies on in range.
  const names = new Set<string>();
  brief.sections = brief.sections
    .map((s) => ({ ...s, name: s.name.trim().slice(0, LIMITS.sectionName) || "Section" }))
    .filter((s) => !names.has(s.name.toLowerCase()) && names.add(s.name.toLowerCase()))
    .slice(0, 7);
  if (brief.sections.length < 2) throw new Error("The brief planned fewer than two sections.");
  return brief;
}

/** The theme the brief chose, as a full theme. */
export function themeFromBrief(brief: Brief): Theme {
  const pairing = PAIRINGS.find((p) => p.name === brief.theme.pairing) ?? PAIRINGS[0];
  const accent = /^#[0-9a-f]{6}$/i.test(brief.theme.accent) ? brief.theme.accent.toLowerCase() : FALLBACK_ACCENT;
  return {
    colors: { accent, ...PALETTES[brief.theme.mode] },
    fonts: { display: pairing.display, body: pairing.body },
    corners: brief.theme.corners,
    mode: brief.theme.mode,
  };
}

/** Page info from the brief, with a safe address. */
export function pageFromBrief(brief: Brief): PageInfo {
  const fromName = brief.person.name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const slug = [brief.page.slug, fromName, "my-portfolio"].find((s) => slugSchema.safeParse(s).success)!;
  return {
    name: brief.person.name.trim().slice(0, LIMITS.pageName) || "My portfolio",
    slug,
    shareTitle: brief.page.shareTitle.trim().slice(0, LIMITS.shareTitle),
    shareDescription: brief.page.shareDescription.trim().slice(0, LIMITS.shareDescription),
  };
}
