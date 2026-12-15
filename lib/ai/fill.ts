import "server-only";

import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";

import { blankSite } from "@/lib/site/blank";
import { buildSiteCss } from "@/lib/site/css";
import { applyChange, parseSite, SiteError, type SiteChange } from "@/lib/site/functions";
import { placeholderInPlaceOf } from "@/lib/site/placeholders";
import { sectionAnchor } from "@/lib/site/render";
import type { Template } from "@/lib/site/templates";
import { isPortraitPhoto } from "@/lib/site/templates/photos";
import { LIMITS, slugSchema, type PageInfo, type Section, type Site } from "@/lib/site/types";

import { limiter } from "./build";
import { fitHeadingsForPhones } from "./fit";
import { MODELS } from "./models";
import { openai, tracing, type AiContext } from "./openai";
import type { AiEvent } from "./protocol";

/** Sections rewritten at the same time. They still go into the page one by one, in order. */
const CONCURRENCY = 4;

/**
 * A template start: the template is already on the page, and the faster model
 * rewrites its words for the person, section by section, while every tag and
 * class stays. One small call plans what goes where (and which sections they
 * don't need, and whether the template's photos suit them); then each section is
 * rewritten. Photos of people always become placeholders, since a stranger's face
 * can't stay on someone's page, and so does every photo that doesn't suit them.
 * Images and icons are swapped for markers before a section goes to the model and
 * put back afterwards, so they can't be damaged and cost no tokens.
 */
export async function fillTemplate(
  ctx: AiContext,
  input: { prompt: string; accountName: string; template: Template },
  emit: (event: AiEvent) => void,
): Promise<{ sections: number }> {
  const { template } = input;
  let site: Site = parseSite(template.site);
  const apply = (change: SiteChange) => {
    site = applyChange(site, change).site;
  };

  emit({ type: "message", text: "Reading what you wrote." });
  const plan = await planFill(ctx, input);
  const swap = photoSwapper(plan.photos);
  const kept = plan.sections.filter((s) => s.keep).map((s) => ({ ...s, html: swap(s.html) }));
  const dropped = plan.sections.filter((s) => !s.keep);

  emit({ type: "message", text: `I’m keeping the ${template.name} design and rewriting it for ${plan.name}.` });
  emit({
    type: "step",
    tool: "fillPlan",
    summary: `${plan.about}; sections: ${kept.map((s) => s.name.toLowerCase()).join(", ")}`,
  });

  const page: SiteChange = { type: "setPageInfo", page: plan.page };
  apply(page);
  emit({ type: "change", change: page });

  if (!plan.photos && template.site.sections.some((s) => /<img\b/.test(s.html))) {
    emit({ type: "message", text: "The template’s photos don’t fit your page, so I’m leaving room for your own." });
  }

  for (const section of dropped) {
    const change: SiteChange = { type: "removeSection", id: section.id };
    apply(change);
    emit({ type: "change", change });
    emit({ type: "step", tool: "removeSection", summary: `${section.templateName}, not needed for you` });
  }

  const anchors = kept.map((s) => ({ name: s.name, anchor: sectionAnchor(s.name) }));
  const links = linkFixer(plan.sections);
  const examples = exampleWords(template, input.prompt);

  const limit = limiter(CONCURRENCY);
  const drafts = kept.map((section) =>
    // Failures become values, so an unawaited draft never rejects unhandled.
    limit(() => rewriteCheckedSection(ctx, { ...input, plan, section, anchors, links, examples })).catch(
      (error: unknown) => (error instanceof Error ? error : new Error(String(error))),
    ),
  );

  let written = 0;
  for (const [index, section] of kept.entries()) {
    emit({ type: "message", text: `Rewriting ${section.name}.` });
    const result = await drafts[index];
    if (ctx.signal?.aborted) break;
    const failed = result instanceof Error;
    // A section that couldn't be rewritten keeps the template's words, with its links still working.
    const html = failed ? links(section.html) : result;
    const change: SiteChange = { type: "updateSection", id: section.id, name: section.name, html };
    apply(change);
    const cleaned = site.sections.find((s) => s.id === section.id)!;
    emit({
      type: "change",
      change: { type: "updateSection", id: section.id, name: cleaned.name, html: cleaned.html },
      css: await buildSiteCss(site),
    });
    if (failed) {
      emit({
        type: "message",
        text: `I couldn’t rewrite ${section.name}, so it still has the template’s example text. Ask me to rewrite it.`,
      });
      continue;
    }
    emit({ type: "step", tool: "updateSection", summary: `${section.name}, rewritten for you` });
    written++;
  }

  if (!written) throw new Error("No section could be rewritten.");
  const placeholders = site.sections.some((s) => /\[[^\]<>]{2,60}\]/.test(s.html));
  const images = site.sections.some((s) => s.html.includes('aria-label="Placeholder image"'));
  emit({
    type: "message",
    text: `Your page is ready. ${placeholders ? "Words in [brackets] are for you to fill in. " : ""}${
      images ? "The plain drawings are placeholders for your own photos. " : ""
    }Click anything on the page to change it, or ask me for changes.`,
  });
  return { sections: written };
}

export type PlannedSection = Section & { templateName: string; keep: boolean; content: string };
type Plan = { name: string; about: string; photos: boolean; page: PageInfo; sections: PlannedSection[] };

const planSchema = z.object({
  name: z
    .string()
    .describe("The page's name: the person's, product's or business's name as they wrote it, or the account name for a person who gave none."),
  about: z.string().describe("Who or what the page is about, a few English words, e.g. 'a meal-planning app for families'."),
  photos: z
    .boolean()
    .describe(
      "True when the template's photos could honestly be photos of their product, place or work (a café on a coffee template, a yoga studio on a pilates one). False when they'd show something else (coffee photos for an app, a pilates studio for a bakery).",
    ),
  page: z.object({
    slug: z.string().describe("Their web address: lowercase with dashes, 3 to 40 characters, e.g. 'tidy-app'."),
    shareTitle: z.string().describe("Title for link previews, under 60 characters, in their language."),
    shareDescription: z.string().describe("One sentence for link previews, under 160 characters, in their language."),
  }),
  sections: z
    .array(
      z.object({
        template: z.string().describe("The template section's name, exactly as listed."),
        keep: z.boolean(),
        name: z.string().describe("The section's name on their page: one or two words, in their language."),
        content: z.string().describe("The facts from their text that go in this section. Never invent any. Empty if none."),
      }),
    )
    .describe("One entry for every template section, in the template's order."),
});

const PLAN_INSTRUCTIONS = `You prepare a website template for its new owner at Folio, a website builder. The template is a finished design. Next, each section will be rewritten for them while its design stays. Read what they wrote and decide what goes where.

- The page is about them: a person, a product or a business. Use the template even if it was made for another kind of site, and fit their material into its sections as well as you can.
- name: as they wrote it. If they gave none and the page is about a person, use the account name you're given.
- For every template section, in order, decide keep. Keep a section when its structure fits what they have, or when a page like theirs needs it (they'll fill gaps in later). Drop it when its structure was made for something they don't have: a class timetable for a bakery or a software product, pricing plans for a job seeker, a team for one person. Never plan to squeeze their facts into a structure built for something else. Always keep the first and the last section.
- name: the template's section name, unless another one fits them better (for a student, "Education" instead of "Experience"). One or two words, in the language they wrote in.
- content: the facts from their text for that section. Never invent employers, clients, numbers, prices, dates, quotes or links.`;

async function planFill(ctx: AiContext, input: { prompt: string; accountName: string; template: Template }): Promise<Plan> {
  const { template } = input;
  const outline = template.site.sections
    .map((s) => `- ${s.name}: ${textOf(s.html).slice(0, 280)}`)
    .join("\n");
  const photos = template.site.sections
    .flatMap((s) => [...s.html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]))
    .filter((img) => !isPortraitPhoto(img))
    .map((img) => `- ${/\balt="([^"]*)"/.exec(img)?.[1] ?? "a photo"}`)
    .join("\n");

  const response = await openai().responses.parse(
    {
      model: MODELS.fill,
      reasoning: { effort: "low" },
      instructions: PLAN_INSTRUCTIONS,
      input: [
        {
          role: "user",
          content: `What they wrote (the only source of facts):
<<<
${input.prompt}
>>>

Account name: ${input.accountName || "(none)"}

The template: ${template.name}, ${template.description}
Its sections, with the template's example text:
${outline}

Its photos:
${photos || "(none)"}`,
        },
      ],
      text: { format: zodTextFormat(planSchema, "plan") },
      ...tracing(ctx, { step: "fill_plan", template: template.id }),
    },
    { signal: ctx.signal },
  );
  const raw = response.output_parsed;
  if (!raw) throw new Error(`The fill plan came back empty (status ${response.status}).`);

  const sections = template.site.sections;
  const used = new Set<string>();
  const planned = sections.map((section, index): PlannedSection => {
    const entry = raw.sections.find((s) => s.template.trim().toLowerCase() === section.name.toLowerCase());
    const edge = index === 0 || index === sections.length - 1;
    let name = entry?.name.trim().slice(0, LIMITS.sectionName) || section.name;
    // Two sections can't share an anchor; fall back to the template's name.
    if (used.has(sectionAnchor(name))) name = section.name;
    const keep = edge || entry?.keep !== false;
    if (keep) used.add(sectionAnchor(name));
    return { ...section, templateName: section.name, name, keep, content: entry?.content.trim() ?? "" };
  });

  const name = raw.name.trim().slice(0, LIMITS.pageName) || input.accountName || template.site.page.name;
  const fromName = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const slug = [raw.page.slug, fromName, "my-site"].find((s) => slugSchema.safeParse(s).success)!;
  return {
    name,
    about: raw.about.trim() || template.name.toLowerCase(),
    photos: raw.photos,
    page: {
      name,
      slug,
      shareTitle: raw.page.shareTitle.trim().slice(0, LIMITS.shareTitle),
      shareDescription: raw.page.shareDescription.trim().slice(0, LIMITS.shareDescription),
    },
    sections: planned,
  };
}

const SECTION_INSTRUCTIONS = `You rewrite one section of a website template for its new owner. The template is a finished design: keep its look, change its words.

Keep the design
- Return the section's HTML with the same tags, classes and attributes. Change the text and the links, nothing else.
- Keep every <i data-keep="N"></i> marker exactly as it is and where it is. Each one is an image or an icon.
- Repeated items (features, plans, questions, jobs, projects, classes, people, prices) keep the template's markup. Remove items they have no material for, or add one by copying an item's markup exactly, so the count fits them. Keep at least one of each, and at most one item made only of placeholders in each list.
- Small badges and labels (like "Beginners" or "New") stay only where they mean something for them; otherwise remove them.
- Keep every text about as long as the template's, so the layout holds. Headlines stay short.
- Links to sections use only the anchors you're given. Point a link to a section that's gone at the closest one, or remove it.

Facts
- Everything on the page is about them. Replace every name, product, company, place, number, price and date from the template.
- Use only facts from what they wrote. Never invent employers, clients, numbers, prices, dates, quotes, testimonials, people or links.
- When the template needs something they didn't give (a price, opening hours, a project, a team member), write a short placeholder in square brackets, in the page's language: [Your price], [Opening hours], [A project you're proud of]. A testimonial they didn't give becomes “[A short quote from a happy customer]” with [Customer name]. Never write "coming soon" or "to be added".
- General copy that isn't a fact (a headline, how a first visit goes, why something matters) can be written from what they told you, plainly.
- Links: their own links if they gave them (https://… with target="_blank" rel="noopener noreferrer", or mailto:…). Their email if they gave it, otherwise mailto:you@example.com with the text [your email].
- A link to a profile (GitHub, LinkedIn, Instagram and the like) stays only if they gave that profile, with their address. Otherwise remove the whole link, marker included. Never reuse a profile link, or its icon, for something else.
- Voice: "I" on one person's page, "we" for a business or a product team. Plain and specific, short sentences. No buzzwords (passionate, leverage, cutting-edge, seamless), no emoji, no exclamation marks.
- Write in the language they wrote in.`;

const sectionSchema = z.object({
  html: z.string().describe("The rewritten section HTML: the template's markup with their words."),
});

type RewriteInput = {
  prompt: string;
  template: Template;
  plan: Plan;
  section: PlannedSection;
  anchors: { name: string; anchor: string }[];
  links: (html: string) => string;
  examples: string[];
};

/** Rewrites a section and checks the result with the site functions; one retry with the reason. */
async function rewriteCheckedSection(ctx: AiContext, input: RewriteInput): Promise<string> {
  const { section } = input;
  const { marked, media } = protectMedia(section.html);
  let feedback: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const rewritten = await rewriteSection(ctx, input, marked, feedback);
    const html = fitHeadingsForPhones(input.links(restoreMedia(rewritten, media)), input.template.site.theme.fonts.display);
    try {
      const { site } = applyChange(blankSite(), { type: "insertSection", section: { name: section.name, html } });
      const text = textOf(site.sections[0].html);
      if (text.length < 20) {
        feedback = "Almost nothing was left after removing disallowed tags. Keep the template's markup.";
        continue;
      }
      const leftover = input.examples.filter((word) => new RegExp(`\\b${word}\\b`, "i").test(text));
      if (leftover.length) {
        feedback = `The template's example text is still there (${leftover.join(", ")}). Replace it with their facts or a bracketed placeholder.`;
        continue;
      }
      return html;
    } catch (error) {
      if (!(error instanceof SiteError)) throw error;
      feedback = error.message;
    }
  }
  throw new Error(`Section "${section.name}" failed its checks twice: ${feedback}`);
}

async function rewriteSection(ctx: AiContext, input: RewriteInput, html: string, feedback?: string): Promise<string> {
  const { section, plan, template } = input;
  const response = await openai().responses.parse(
    {
      model: MODELS.fill,
      reasoning: { effort: "low" },
      instructions: SECTION_INSTRUCTIONS,
      input: [
        {
          role: "user",
          content: `What they wrote (the only source of facts):
<<<
${input.prompt}
>>>

The page is about: ${plan.name}, ${plan.about}.
The template: ${template.name}.
The page's sections and their anchors:
${input.anchors.map((a) => `${a.name}: #${a.anchor}`).join("\n")}

Rewrite the "${section.name}" section (the template's "${section.templateName}" section).
Facts for it: ${section.content || "none given. Write general copy where it fits, and bracketed placeholders where facts are needed."}

The template's HTML:
${html}${feedback ? `\n\nYour last attempt was rejected: ${feedback} Fix that.` : ""}`,
        },
      ],
      text: { format: zodTextFormat(sectionSchema, "section") },
      ...tracing(ctx, { step: "fill_section", template: template.id, section: section.name }),
    },
    { signal: ctx.signal },
  );
  const out = response.output_parsed?.html.trim();
  if (!out) throw new Error(`Section "${section.name}" came back empty (status ${response.status}).`);
  return out;
}

/**
 * Swaps template photos for placeholders in the same box: photos of people
 * always, and every other photo when it doesn't suit the page.
 */
export function photoSwapper(keepPhotos: boolean): (html: string) => string {
  let variant = 0;
  return (html) =>
    html.replace(/<img\b[^>]*>/g, (img) => {
      const portrait = isPortraitPhoto(img);
      if (keepPhotos && !portrait) return img;
      const className = /\bclass="([^"]*)"/.exec(img)?.[1] ?? "";
      return placeholderInPlaceOf(portrait ? "portrait" : "cover", className, variant++);
    });
}

/** Swaps every image and inline SVG (photos, placeholder images and icons) for a numbered marker. */
export function protectMedia(html: string): { marked: string; media: string[] } {
  const media: string[] = [];
  const marked = html.replace(
    /<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/g,
    (tag) => `<i data-keep="${media.push(tag) - 1}"></i>`,
  );
  return { marked, media };
}

/** Puts the images and SVGs back; a marker the model made up disappears. */
export function restoreMedia(html: string, media: string[]): string {
  return html.replace(/<i\s+data-keep="(\d+)"\s*(?:\/>|>\s*<\/i>)/g, (_, n: string) => media[Number(n)] ?? "");
}

/**
 * Keeps same-page links working after the plan renamed or dropped sections: a
 * link to a renamed section follows it, and a link to a dropped one is removed.
 */
export function linkFixer(sections: PlannedSection[]): (html: string) => string {
  const target = new Map<string, string>();
  for (const s of sections) {
    if (!s.keep) continue;
    target.set(sectionAnchor(s.name), sectionAnchor(s.name));
    target.set(sectionAnchor(s.templateName), sectionAnchor(s.name));
  }
  return (html) =>
    html.replace(/<a\b[^>]*?\bhref="#([^"]*)"[^>]*>[\s\S]*?<\/a>/g, (link, anchor: string) => {
      const to = target.get(anchor);
      return to ? link.replace(`href="#${anchor}"`, `href="#${to}"`) : "";
    });
}

/** The template's example names that must not survive, unless the person used them too. */
function exampleWords(template: Template, prompt: string): string[] {
  return template.site.page.name
    .split(/\s+/)
    .filter((word) => word.length > 3 && !new RegExp(`\\b${word}\\b`, "i").test(prompt));
}

function textOf(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
