import "server-only";

import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";

import { sectionAnchor } from "@/lib/site/render";
import { SAMPLE_SITE } from "@/lib/site/sample";

import type { Brief } from "./brief";
import { MODELS } from "./models";
import { openai, tracing, type AiContext } from "./openai";

const sectionSchema = z.object({
  html: z.string().describe("The section's HTML: one root element, Tailwind classes only."),
});

/** Two sections of the hand-written sample, to show the class vocabulary and the level of finish. */
const EXAMPLES = SAMPLE_SITE.sections
  .filter((s) => s.id === "intro0001" || s.id === "work00001")
  .map((s) => `<!-- ${s.name} -->\n${s.html.trim()}`)
  .join("\n\n");

export const SECTION_RULES = `Section HTML rules (the page is checked and anything else is removed)
- One root element: <header> for the intro, <section> for the rest. Start it with the container recipe from the style guide.
- Tags: section, header, footer, nav, div, article, aside, h1-h4, p, span, a, strong, em, small, ul, ol, li, dl, dt, dd, blockquote, figure, figcaption, time, table rows, br, hr, and simple inline <svg> icons (path, circle, rect, line, polyline).
- No <img>, no <script>, no <style>, no style="" attributes, no forms or buttons (use <a> for buttons), no event handlers.
- Styling with Tailwind classes only. Colors only through these theme classes: bg-bg, bg-surface, bg-fg, bg-accent, text-fg, text-muted, text-bg, text-accent, text-on-accent, bg-on-accent, border-line, plus opacity like bg-accent/10 or border-on-accent/30. Never Tailwind palette colors (no text-gray-500, bg-blue-600) and never hex colors.
- Headings h1-h4 already use the display font. Use font-display on big numbers or other display text.
- Use rounded-* classes for corners; the theme scales them.
- Mobile first: it must look right 390px wide with no sideways scrolling. Add md: and lg: for larger screens. Stack columns on mobile (grid gap-6 md:grid-cols-3).
- Big type must fit a phone: the longest word of a headline has to fit in about 340px. Keep display text at text-4xl or text-5xl on phones and grow it with sm:, md: and lg:. Syne (the Bold pairing) is very wide: with it, any heading with a word over 8 letters stays at text-3xl on phones.
- Links: https://… (with target="_blank"), mailto:…, or #anchor for another section on this page. Nothing else.
- No images exist yet. For visual interest use big numbers, strong type, accent blocks (bg-accent/10), initials in a circle, tags, dividers and simple SVG icons. Never leave an empty box where a picture would go. If their work is visual (photos, illustration, product design) and a picture clearly belongs, one framed area with a short bracketed label like [Add a photo of your work] is fine: at most one per section, kept no larger than half the content width on desktop.

Writing rules
- Only facts from what the person wrote. Never invent employers, dates, numbers, clients, quotes, testimonials or links.
- When something is missing, use a short placeholder in square brackets, in the page's language, that they'll replace: <a href="mailto:you@example.com">[your email]</a>, [A project you're proud of]. Never write "to be added" or "coming soon". Don't make up placeholder items (titles, projects, clients) they didn't mention, except where the brief asks for them. Leave out profiles they didn't mention.
- Never paste their own words back in quotes or as a blockquote; rewrite them. Only a quote they gave as a quote may appear as one.
- Show big (display size, stat cards) only the facts listed in this section's content. Other facts may appear in a sentence at most, so the same number is never the hero of two sections.
- First person, plain and specific. Short sentences. No buzzwords (passionate, leverage, cutting-edge, synergy, innovative), no emoji, no exclamation marks.
- Keep it tight: under 6,000 characters of HTML.`;

const INSTRUCTIONS = `You write one section of a one-page portfolio at a time, as HTML with Tailwind classes, following a design brief.

${SECTION_RULES}

Design
- Follow the brief's style guide exactly, so every section looks like the same page.
- Make it look designed: clear hierarchy, generous spacing, one strong idea per section, the accent used with intent.
- The intro has a small nav at the top: their name on the left linking to #{first anchor}, and links to 2 to 4 other sections on the right (hidden on mobile with hidden sm:flex). Then a big headline that says what they do and why it matters, a short paragraph, and one or two buttons.
- The contact section is a strong ending: a short invitation and their contact links as buttons. It always has an email button: their email if they gave one, otherwise the [your email] placeholder in the page's language.

Here are two sections from a finished example page. Learn the level of finish and the class vocabulary; don't copy its content:

${EXAMPLES}`;

export type SectionPlan = Brief["sections"][number];

/** Writes one section's HTML. `feedback` explains why the last attempt was rejected. */
export async function writeSection(
  ctx: AiContext,
  input: { prompt: string; brief: Brief; index: number; feedback?: string },
): Promise<string> {
  const { brief, index } = input;
  const plan = brief.sections[index];
  const anchors = brief.sections.map((s) => `${s.name}: #${sectionAnchor(s.name)}`).join("\n");

  const response = await openai().responses.parse(
    {
      model: ctx.draft?.model ?? MODELS.draft,
      reasoning: { effort: "low" },
      instructions: INSTRUCTIONS.replace("{first anchor}", sectionAnchor(brief.sections[0].name)),
      input: [
        {
          role: "user",
          content: `What the person wrote (the only source of facts):
<<<
${input.prompt}
>>>

Design brief:
${JSON.stringify({ person: brief.person, direction: brief.direction, theme: brief.theme }, null, 2)}

Style guide (reuse these recipes):
${brief.styleGuide}

The page's sections and their anchors:
${anchors}

Write section ${index + 1} of ${brief.sections.length}: "${plan.name}".
Purpose: ${plan.purpose}
Content: ${plan.content}${input.feedback ? `\n\nYour last attempt was rejected: ${input.feedback} Fix that.` : ""}`,
        },
      ],
      text: { format: zodTextFormat(sectionSchema, "section") },
      ...tracing(ctx, { step: "section", section: plan.name, section_index: index }),
    },
    { signal: ctx.signal },
  );
  const html = response.output_parsed?.html.trim();
  if (!html) throw new Error(`Section "${plan.name}" came back empty (status ${response.status}).`);
  return html;
}
