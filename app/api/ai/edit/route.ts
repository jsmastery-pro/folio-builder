import { auth, currentUser } from "@clerk/nextjs/server";
import { z } from "zod";

import { runChatEdit, type EditScope } from "@/lib/ai/edit";
import { MODELS } from "@/lib/ai/models";
import { AiUnavailableError, type AiContext } from "@/lib/ai/openai";
import { aiEventStream } from "@/lib/ai/protocol";
import { simulation } from "@/lib/analytics/events";
import { changesPage, outOfAiEdits, refundAiEdit, reserveAiEdit } from "@/lib/billing";
import { PRO_PLAN } from "@/lib/plans";
import { captureServerError, requestPersonaType, trackServer } from "@/lib/analytics/server";
import { parseSite, SiteError } from "@/lib/site/functions";
import { sectionIdSchema } from "@/lib/site/types";

export const maxDuration = 120;

const MAX_REQUEST_LENGTH = 2000;

const bodySchema = z.object({
  siteId: z.string().regex(/^[a-z0-9]{6,40}$/),
  request: z.string().trim().min(1).max(MAX_REQUEST_LENGTH),
  /** The draft lives in the browser until saving exists (step 2h), so it comes with the request. */
  site: z.unknown(),
  selection: z
    .object({
      sectionId: sectionIdSchema,
      path: z.array(z.number().int().min(0)).max(40),
      label: z.string().max(40),
      html: z.string().max(40_000),
    })
    .nullable(),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(4000) })).max(12),
});

/** A chat edit: changes only what was asked, streamed to the editor as JSON lines. */
export async function POST(request: Request) {
  const { userId, has } = await auth.protect();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Write your request in under 2,000 characters." }, { status: 400 });
  }
  const { siteId, selection, history } = parsed.data;

  let site;
  try {
    site = parseSite(parsed.data.site);
  } catch (error) {
    return Response.json(
      { error: error instanceof SiteError ? error.message : "The page couldn’t be read." },
      { status: 400 },
    );
  }
  const scope: EditScope = !selection
    ? { kind: "page" }
    : selection.path.length
      ? { kind: "element", sectionId: selection.sectionId, path: selection.path, label: selection.label, html: selection.html }
      : { kind: "section", sectionId: selection.sectionId };
  if (scope.kind !== "page" && !site.sections.some((s) => s.id === scope.sectionId)) {
    return Response.json({ error: "The selected section isn’t on the page any more." }, { status: 400 });
  }

  // Every AI request is one AI edit, taken before it runs.
  const pro = has({ plan: PRO_PLAN });
  const reserved = await reserveAiEdit(userId, pro);
  if (!reserved.ok) return outOfAiEdits(pro, reserved.limit);

  const user = await currentUser();
  const marking = simulation(user?.primaryEmailAddress?.emailAddress, await requestPersonaType());
  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());
  const ctx: AiContext = { userId, simulation: marking, siteId, traceId: crypto.randomUUID(), signal: abort.signal };

  let changed = false;
  const body = aiEventStream(
    async (send) => {
      const emit: typeof send = (event) => {
        if (changesPage(event)) changed = true;
        send(event);
      };
      try {
        const { tools } = await runChatEdit(ctx, { site, request: parsed.data.request, scope, history }, emit);
        emit({ type: "done" });
        if (tools.length) {
          await trackServer(
            "ai_edit_applied",
            { site_id: siteId, scope: scope.kind === "page" ? "page" : "selection", model: MODELS.edit, tools },
            { distinctId: userId, simulation: marking },
          );
        }
      } catch (error) {
        // Nothing on the page changed, so the edit isn't counted.
        if (!changed) await refundAiEdit(userId, reserved.month).catch(() => {});
        if (abort.signal.aborted) return;
        emit({
          type: "error",
          message:
            error instanceof AiUnavailableError
              ? "The AI isn’t set up on this server yet."
              : "That didn’t work. Try asking again.",
        });
        await captureServerError(error, { distinctId: userId, simulation: marking, properties: { where: "ai_edit", site_id: siteId } });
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
