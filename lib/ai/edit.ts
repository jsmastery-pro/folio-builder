import "server-only";

import type OpenAI from "openai";
import { toResponseInputItems } from "openai/lib/responses/ResponseInputItems";
import { z } from "zod";

import { buildSiteCss } from "@/lib/site/css";
import { PAIRINGS, type FontName } from "@/lib/site/fonts";
import { applyChange, SiteError, type SiteChange } from "@/lib/site/functions";
import { PALETTES } from "@/lib/site/presets";
import { sanitize } from "@/lib/site/sanitize";
import type { Site } from "@/lib/site/types";

import { fitHeadingsForPhones } from "./fit";
import { MODELS } from "./models";
import { openai, tracing, type AiContext } from "./openai";
import type { AiEvent } from "./protocol";
import { SECTION_RULES } from "./sections";

/** What the request is about: the whole page, one section, or one element of a section. */
export type EditScope =
  | { kind: "page" }
  | { kind: "section"; sectionId: string }
  | { kind: "element"; sectionId: string; path: number[]; label: string; html: string };

export type ChatTurn = { role: "user" | "assistant"; text: string };

const MAX_ROUNDS = 4;

type Tool = OpenAI.Responses.FunctionTool;
const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });
const fn = (name: string, description: string, properties: Record<string, unknown>): Tool => ({
  type: "function",
  name,
  description,
  strict: true,
  parameters: { type: "object", properties, required: Object.keys(properties), additionalProperties: false },
});

const PAIRING_NAMES = PAIRINGS.map((p) => p.name);

/** The site functions, as tools. Optional arguments are nullable (strict mode needs every key). */
const TOOLS = {
  updateSection: fn("updateSection", "Replace a section's HTML and/or rename it. Send the whole section HTML.", {
    id: { type: "string" },
    name: nullable({ type: "string" }),
    html: nullable({ type: "string" }),
  }),
  insertSection: fn("insertSection", "Add a new section at a position (0 is the top).", {
    index: { type: "integer" },
    name: { type: "string" },
    html: { type: "string" },
  }),
  removeSection: fn("removeSection", "Delete a section.", { id: { type: "string" } }),
  moveSection: fn("moveSection", "Move a section to a new position (0 is the top).", {
    id: { type: "string" },
    toIndex: { type: "integer" },
  }),
  setSectionHidden: fn("setSectionHidden", "Hide or show a section without deleting it.", {
    id: { type: "string" },
    hidden: { type: "boolean" },
  }),
  setTheme: fn("setTheme", "Change the look: accent color, font pairing, corners, light or dark. Null keeps a value.", {
    accent: nullable({ type: "string", description: "Six-digit hex, like #3047f0." }),
    pairing: nullable({ type: "string", enum: PAIRING_NAMES }),
    corners: nullable({ type: "string", enum: ["sharp", "soft", "round"] }),
    mode: nullable({ type: "string", enum: ["light", "dark"] }),
  }),
  setPageInfo: fn("setPageInfo", "Change the page's name, or its title and description for link previews.", {
    name: nullable({ type: "string" }),
    shareTitle: nullable({ type: "string" }),
    shareDescription: nullable({ type: "string" }),
  }),
  replaceElement: fn("replaceElement", "Replace the selected element with new HTML: exactly one root element.", {
    html: { type: "string" },
  }),
};

const argsSchemas = {
  updateSection: z.object({ id: z.string(), name: z.string().nullable(), html: z.string().nullable() }),
  insertSection: z.object({ index: z.number().int(), name: z.string(), html: z.string() }),
  removeSection: z.object({ id: z.string() }),
  moveSection: z.object({ id: z.string(), toIndex: z.number().int() }),
  setSectionHidden: z.object({ id: z.string(), hidden: z.boolean() }),
  setTheme: z.object({
    accent: z.string().nullable(),
    pairing: z.string().nullable(),
    corners: z.enum(["sharp", "soft", "round"]).nullable(),
    mode: z.enum(["light", "dark"]).nullable(),
  }),
  setPageInfo: z.object({ name: z.string().nullable(), shareTitle: z.string().nullable(), shareDescription: z.string().nullable() }),
  replaceElement: z.object({ html: z.string() }),
};
type ToolName = keyof typeof TOOLS;

/** Sizes the headings of new section HTML for phones, as the first draft does. */
function fitChange(change: SiteChange, displayFont: FontName): SiteChange {
  if (change.type === "insertSection") {
    return { ...change, section: { ...change.section, html: fitHeadingsForPhones(change.section.html, displayFont) } };
  }
  if (change.type === "updateSection" && change.html) {
    return { ...change, html: fitHeadingsForPhones(change.html, displayFont) };
  }
  return change;
}

/** Turns a tool call into a site change. Throws a message the model can act on. */
function toChange(name: ToolName, raw: unknown, scope: EditScope): SiteChange {
  const inScope = (id: string) => {
    if (scope.kind !== "page" && id !== scope.sectionId) {
      throw new SiteError("Only the selected section may be changed.");
    }
  };
  switch (name) {
    case "updateSection": {
      const a = argsSchemas.updateSection.parse(raw);
      inScope(a.id);
      return { type: "updateSection", id: a.id, ...(a.name ? { name: a.name } : {}), ...(a.html ? { html: a.html } : {}) };
    }
    case "insertSection": {
      const a = argsSchemas.insertSection.parse(raw);
      return { type: "insertSection", index: Math.max(0, a.index), section: { name: a.name, html: a.html } };
    }
    case "removeSection": {
      const a = argsSchemas.removeSection.parse(raw);
      inScope(a.id);
      return { type: "removeSection", id: a.id };
    }
    case "moveSection": {
      const a = argsSchemas.moveSection.parse(raw);
      return { type: "moveSection", id: a.id, toIndex: Math.max(0, a.toIndex) };
    }
    case "setSectionHidden": {
      const a = argsSchemas.setSectionHidden.parse(raw);
      inScope(a.id);
      return { type: "setSectionHidden", id: a.id, hidden: a.hidden };
    }
    case "setTheme": {
      const a = argsSchemas.setTheme.parse(raw);
      const pairing = a.pairing ? PAIRINGS.find((p) => p.name === a.pairing) : undefined;
      if (a.accent && !/^#[0-9a-f]{6}$/i.test(a.accent)) throw new SiteError("accent must be a six-digit hex color.");
      return {
        type: "setTheme",
        theme: {
          ...(a.accent || a.mode ? { colors: { ...(a.mode ? PALETTES[a.mode] : {}), ...(a.accent ? { accent: a.accent } : {}) } } : {}),
          ...(pairing ? { fonts: { display: pairing.display, body: pairing.body } } : {}),
          ...(a.corners ? { corners: a.corners } : {}),
          ...(a.mode ? { mode: a.mode } : {}),
        },
      };
    }
    case "setPageInfo": {
      const a = argsSchemas.setPageInfo.parse(raw);
      return {
        type: "setPageInfo",
        page: {
          ...(a.name ? { name: a.name } : {}),
          ...(a.shareTitle !== null ? { shareTitle: a.shareTitle } : {}),
          ...(a.shareDescription !== null ? { shareDescription: a.shareDescription } : {}),
        },
      };
    }
    case "replaceElement":
      throw new Error("replaceElement is handled separately.");
  }
}

const BASE_INSTRUCTIONS = `You are the agent in Folio's portfolio editor. You change the person's one-page portfolio when they ask, only through the tools, which are the site functions.

How to work
- Change only what they asked for. Keep every other word, class and section exactly as it is.
- When you change a section, send its whole HTML with your edit made and everything else untouched.
- Keep the page's existing style: reuse the classes the other sections use.
- Theme changes (color, fonts, corners, dark mode) go through setTheme, not through classes.
- If the request is unclear or impossible with these tools, don't guess: say so in one sentence and make no change.
- When you're done, reply with one short sentence saying what you changed, addressed to them ("I made your name bigger.").

${SECTION_RULES}`;

const SCOPE_NOTES = {
  section: "They selected one section. Change only that section, with updateSection (its id is given).",
  element:
    "They selected one element. Change only that element: call replaceElement once with its new HTML, one root element of the same kind unless they asked otherwise. Keep its classes unless the request is about style.",
};

/**
 * A chat edit: the faster model calls site functions until the request is done.
 * Each change is applied here first (cleaned on the server), then streamed to the
 * editor. Returns the tools that changed something, for `ai_edit_applied`.
 */
export async function runChatEdit(
  ctx: AiContext,
  input: { site: Site; request: string; scope: EditScope; history: ChatTurn[] },
  emit: (event: AiEvent) => void,
): Promise<{ tools: string[] }> {
  let site = input.site;
  const { scope } = input;
  const tools: Tool[] =
    scope.kind === "element"
      ? [TOOLS.replaceElement]
      : scope.kind === "section"
        ? [TOOLS.updateSection]
        : Object.values(TOOLS).filter((t) => t.name !== "replaceElement");

  const context =
    scope.kind === "element"
      ? `The selected element (a ${scope.label.toLowerCase()} in section ${scope.sectionId}):\n${scope.html}\n\nIts section, for context only:\n${site.sections.find((s) => s.id === scope.sectionId)?.html ?? ""}`
      : scope.kind === "section"
        ? `The selected section:\n${JSON.stringify(site.sections.find((s) => s.id === scope.sectionId))}`
        : `The page:\n${JSON.stringify({ page: site.page, theme: { ...site.theme, pairing: PAIRINGS.find((p) => p.display === site.theme.fonts.display && p.body === site.theme.fonts.body)?.name ?? null }, sections: site.sections })}`;

  const history = input.history
    .slice(-6)
    .map((turn) => `${turn.role === "user" ? "They" : "You"}: ${turn.text}`)
    .join("\n");

  const conversation: OpenAI.Responses.ResponseInput = [
    {
      role: "user",
      content: `${history ? `Earlier in this chat:\n${history}\n\n` : ""}${context}\n\nTheir request: ${input.request}`,
    },
  ];
  const instructions = scope.kind === "page" ? BASE_INSTRUCTIONS : `${BASE_INSTRUCTIONS}\n\n${SCOPE_NOTES[scope.kind]}`;

  const used = new Set<string>();
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const response = await openai().responses.create(
      {
        model: MODELS.edit,
        reasoning: { effort: "low" },
        instructions,
        input: conversation,
        tools,
        parallel_tool_calls: true,
        ...tracing(ctx, { step: "edit", scope: scope.kind, round }),
      },
      { signal: ctx.signal },
    );
    const calls = response.output.filter((item): item is OpenAI.Responses.ResponseFunctionToolCall => item.type === "function_call");
    if (!calls.length) {
      const text = response.output_text.trim();
      emit({ type: "message", text: text || (used.size ? "Done." : "I didn’t change anything.") });
      return { tools: [...used] };
    }

    // The model's output (reasoning and calls) goes back in, followed by each call's result.
    conversation.push(...toResponseInputItems(response.output));
    for (const call of calls) {
      let output: string;
      try {
        const args: unknown = JSON.parse(call.arguments);
        if (call.name === "replaceElement" && scope.kind === "element") {
          const html = sanitize(
            fitHeadingsForPhones(argsSchemas.replaceElement.parse(args).html.trim(), site.theme.fonts.display),
          );
          if (!/^<[a-z]/i.test(html)) throw new SiteError("Send one HTML element.");
          emit({ type: "element", sectionId: scope.sectionId, path: scope.path, html });
          emit({ type: "step", tool: "updateSection", summary: `Changed the ${scope.label.toLowerCase()}` });
          used.add("updateSection");
          output = "Done.";
        } else {
          const change = fitChange(toChange(call.name as ToolName, args, scope), site.theme.fonts.display);
          const before = new Set(site.sections.map((s) => s.id));
          const result = applyChange(site, change);
          site = result.site;
          // A new section is sent with the id it got here, so the editor ends up the same.
          const added = site.sections.find((s) => !before.has(s.id));
          const applied: SiteChange =
            change.type === "insertSection" && added
              ? { ...change, index: site.sections.indexOf(added), section: added }
              : change;
          emit({ type: "change", change: applied, css: await buildSiteCss(site) });
          emit({ type: "step", tool: call.name, summary: result.label });
          used.add(call.name);
          output = `Done: ${result.label}.`;
        }
      } catch (error) {
        output = `Not applied: ${error instanceof SiteError || error instanceof z.ZodError ? error.message : "invalid arguments"}`;
      }
      conversation.push({ type: "function_call_output", call_id: call.call_id, output });
    }
  }
  emit({ type: "message", text: used.size ? "Done. Tell me if you want more changes." : "I couldn’t make that change." });
  return { tools: [...used] };
}
