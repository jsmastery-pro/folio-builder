import { auth, currentUser } from "@clerk/nextjs/server";
import { z } from "zod";

import { buildFirstDraft } from "@/lib/ai/build";
import { firstDraftModel } from "@/lib/ai/experiment";
import { fillTemplate } from "@/lib/ai/fill";
import { MAX_PROMPT_LENGTH, MODELS } from "@/lib/ai/models";
import { AiUnavailableError, type AiContext } from "@/lib/ai/openai";
import { aiEventStream } from "@/lib/ai/protocol";
import { simulation } from "@/lib/analytics/events";
import { changesPage, outOfAiEdits, refundAiEdit, reserveAiEdit } from "@/lib/billing";
import { PRO_PLAN } from "@/lib/plans";
import { captureServerError, requestPersonaType, trackServer } from "@/lib/analytics/server";
import { getTemplate, TEMPLATE_IDS } from "@/lib/site/templates";

/** A first draft takes a minute or two; a template fill is faster. */
export const maxDuration = 300;

const bodySchema = z.object({
  prompt: z.string().trim().min(1).max(MAX_PROMPT_LENGTH),
  siteId: z.string().regex(/^[a-z0-9]{6,40}$/),
  /** Start from this template: the AI rewrites its words and keeps its design. */
  template: z.enum(TEMPLATE_IDS).optional(),
});

/** Builds a first draft from a prompt, or fills a template, and streams it to the editor as JSON lines. */
export async function POST(request: Request) {
  const { userId, has } = await auth.protect();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: `Write between 1 and ${MAX_PROMPT_LENGTH.toLocaleString("en")} characters about your page.` },
      { status: 400 },
    );
  }
  const { prompt, siteId, template } = parsed.data;

  // Every AI request is one AI edit, taken before it runs.
  const pro = has({ plan: PRO_PLAN });
  const reserved = await reserveAiEdit(userId, pro);
  if (!reserved.ok) return outOfAiEdits(pro, reserved.limit);

  const user = await currentUser();
  const marking = simulation(user?.primaryEmailAddress?.emailAddress, await requestPersonaType());
  const accountName = [user?.firstName, user?.lastName].filter(Boolean).join(" ");

  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());
  // The model experiment covers first drafts from a prompt only; templates keep the faster model.
  const draft = template ? undefined : await firstDraftModel(userId);
  const ctx: AiContext = { userId, simulation: marking, siteId, traceId: crypto.randomUUID(), signal: abort.signal, draft };

  let changed = false;
  const body = aiEventStream(
    async (send) => {
      const emit: typeof send = (event) => {
        if (changesPage(event)) changed = true;
        send(event);
      };
      const started = Date.now();
      try {
        const { sections } = template
          ? await fillTemplate(ctx, { prompt, accountName, template: getTemplate(template) }, emit)
          : await buildFirstDraft(ctx, { prompt, accountName }, emit);
        const durationMs = Date.now() - started;
        emit({ type: "done", sections, durationMs });
        await trackServer(
          "site_generated",
          template
            ? { site_id: siteId, start: "template", template, model: MODELS.fill, sections, duration_ms: durationMs }
            : {
                site_id: siteId,
                start: "prompt",
                model: draft?.model ?? MODELS.draft,
                ...(draft?.variant ? { first_draft_model: draft.variant } : {}),
                sections,
                duration_ms: durationMs,
              },
          { distinctId: userId, simulation: marking },
        );
      } catch (error) {
        // Nothing on the page changed, so the edit isn't counted.
        if (!changed) await refundAiEdit(userId, reserved.month).catch(() => {});
        if (abort.signal.aborted) return;
        emit({
          type: "error",
          message:
            error instanceof AiUnavailableError
              ? "The AI isn’t set up on this server yet."
              : "Something went wrong while writing your page. You can keep what’s here, or build it again.",
        });
        await captureServerError(error, { distinctId: userId, simulation: marking, properties: { where: "ai_build", site_id: siteId, ...(template ? { template } : {}) } });
      }
    },
    () => abort.abort(),
  );

  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "x-ai-edits-left": String(reserved.left),
      "x-ai-edits-limit": String(reserved.limit),
    },
  });
}
