import "server-only";

import { blankSite } from "@/lib/site/blank";
import { buildSiteCss } from "@/lib/site/css";
import { applyChange, SiteError, type SiteChange } from "@/lib/site/functions";
import type { Site } from "@/lib/site/types";

import { pageFromBrief, themeFromBrief, writeBrief, type Brief } from "./brief";
import { fitHeadingsForPhones } from "./fit";
import type { AiContext } from "./openai";
import type { AiEvent } from "./protocol";
import { writeSection } from "./sections";

/** Sections written at the same time. They still go into the page one by one, in order. */
const CONCURRENCY = 3;

/**
 * The first draft: a design brief, then one section at a time. Every change is a
 * site function, applied here first (so it is cleaned on the server) and then
 * streamed to the editor, which applies the same change.
 */
export async function buildFirstDraft(
  ctx: AiContext,
  input: { prompt: string; accountName: string },
  emit: (event: AiEvent) => void,
): Promise<{ sections: number }> {
  let site: Site = blankSite();
  const apply = (change: SiteChange) => {
    const result = applyChange(site, change);
    site = result.site;
    return result;
  };

  emit({ type: "message", text: "Reading what you wrote." });
  const brief = await writeBrief(ctx, input.prompt, input.accountName);

  emit({
    type: "message",
    text: `Here’s my design brief. I’m going with ${lowerFirst(brief.direction)}, ${lowerFirst(brief.why)}`.replace(/\.?$/, "."),
  });
  emit({
    type: "step",
    tool: "designBrief",
    summary: `${brief.person.role}; sections: ${brief.sections.map((s) => s.name.toLowerCase()).join(", ")}`,
  });

  const theme: SiteChange = { type: "setTheme", theme: themeFromBrief(brief) };
  apply(theme);
  emit({ type: "change", change: theme });
  const page: SiteChange = { type: "setPageInfo", page: pageFromBrief(brief) };
  apply(page);
  emit({ type: "change", change: page });

  // Start up to CONCURRENCY sections at once; insert them strictly in order.
  const limit = limiter(CONCURRENCY);
  const drafts = brief.sections.map((_, index) =>
    // Failures become values, so an unawaited draft never rejects unhandled.
    limit(() => writeCheckedSection(ctx, input.prompt, brief, index)).catch((error: unknown) =>
      error instanceof Error ? error : new Error(String(error)),
    ),
  );

  let written = 0;
  for (const [index, plan] of brief.sections.entries()) {
    emit({ type: "message", text: `Writing the ${plan.name} section.` });
    const html = await drafts[index];
    if (ctx.signal?.aborted) break;
    if (html instanceof Error) {
      emit({ type: "message", text: `I couldn’t write ${plan.name}. Ask me to add it once the draft is done.` });
      continue;
    }
    const result = apply({ type: "insertSection", index: site.sections.length, section: { name: plan.name, html } });
    const added = result.site.sections[result.site.sections.length - 1];
    // Send the cleaned section with its id, so the editor ends up with exactly this.
    emit({
      type: "change",
      change: { type: "insertSection", index: site.sections.length - 1, section: added },
      css: await buildSiteCss(site),
    });
    emit({ type: "step", tool: "insertSection", summary: `${plan.name}, written and designed` });
    written++;
  }

  if (!written) throw new Error("No section could be written.");
  emit({
    type: "message",
    text: "Your first draft is ready. Click anything on the page to change it, or ask me for changes.",
  });
  return { sections: written };
}

/** Writes a section and checks it with the site functions; one retry with the reason. */
async function writeCheckedSection(ctx: AiContext, prompt: string, brief: Brief, index: number): Promise<string> {
  let feedback: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const html = fitHeadingsForPhones(
      await writeSection(ctx, { prompt, brief, index, feedback }),
      themeFromBrief(brief).fonts.display,
    );
    try {
      const { site } = applyChange(blankSite(), { type: "insertSection", section: { name: brief.sections[index].name, html } });
      const cleaned = site.sections[0].html;
      if (cleaned.replace(/<[^>]*>/g, "").trim().length < 20) {
        feedback = "Almost nothing was left after removing disallowed tags. Use only the allowed tags and classes.";
        continue;
      }
      return html;
    } catch (error) {
      if (!(error instanceof SiteError)) throw error;
      feedback = `${error.message} Keep it under 6,000 characters.`;
    }
  }
  throw new Error(`Section "${brief.sections[index].name}" failed its checks twice: ${feedback}`);
}

/** Runs at most `max` tasks at a time. */
export function limiter(max: number) {
  let active = 0;
  const queue: (() => void)[] = [];
  return <T>(task: () => Promise<T>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const run = () => {
        active++;
        task()
          .then(resolve, reject)
          .finally(() => {
            active--;
            queue.shift()?.();
          });
      };
      if (active < max) run();
      else queue.push(run);
    });
}

function lowerFirst(text: string): string {
  return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}
