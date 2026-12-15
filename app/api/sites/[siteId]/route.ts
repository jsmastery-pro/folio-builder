import { auth } from "@clerk/nextjs/server";
import { z } from "zod";

import { simulation } from "@/lib/analytics/events";
import { captureServerError, requestPersonaType } from "@/lib/analytics/server";
import { SiteError } from "@/lib/site/functions";
import { saveSite } from "@/lib/sites";

const ID = /^[a-z0-9]{6,40}$/;

const bodySchema = z.object({
  draft: z.unknown(),
  baseRevision: z.number().int().min(0),
  addVersion: z.boolean(),
  removeVersions: z.array(z.string().regex(ID)).max(50),
});

/** Autosave: replaces the site's draft. The editor calls this a moment after the user stops editing. */
export async function PUT(request: Request, { params }: RouteContext<"/api/sites/[siteId]">) {
  const { userId } = await auth.protect();
  const { siteId } = await params;
  if (!ID.test(siteId)) return Response.json({ error: "There's no site here." }, { status: 404 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "That save wasn't understood." }, { status: 400 });

  try {
    const result = await saveSite(userId, siteId, parsed.data);
    if (result.ok) return Response.json({ revision: result.revision });
    return result.reason === "conflict"
      ? Response.json({ error: "This site was changed in another tab." }, { status: 409 })
      : Response.json({ error: "There's no site here." }, { status: 404 });
  } catch (error) {
    if (error instanceof SiteError) return Response.json({ error: error.message }, { status: 400 });
    await captureServerError(error, { distinctId: userId, simulation: simulation(null, await requestPersonaType()), properties: { where: "site_save", site_id: siteId } });
    return Response.json({ error: "Saving failed. Your changes are still in this tab." }, { status: 500 });
  }
}
