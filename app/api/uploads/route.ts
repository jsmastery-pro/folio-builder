import { auth } from "@clerk/nextjs/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

import { simulation } from "@/lib/analytics/events";
import { captureServerError, requestPersonaType } from "@/lib/analytics/server";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, UPLOAD_PATH } from "@/lib/uploads";
import { ownsSite } from "@/lib/sites";

/**
 * Image uploads go from the browser straight to our Blob store. This route only
 * hands out a short-lived upload token: to a signed-in user, for one of their own
 * sites, for an image of an allowed type up to 4 MB. Blob enforces the type and
 * size on the upload itself.
 */
export async function POST(request: Request) {
  const { userId } = await auth.protect();
  const body = (await request.json().catch(() => null)) as HandleUploadBody | null;
  // We don't ask Blob for an upload-completed callback, so a token request is the only thing this route takes.
  if (body?.type !== "blob.generate-client-token") {
    return Response.json({ error: "That upload wasn't understood." }, { status: 400 });
  }

  try {
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const siteId = parsePayload(clientPayload);
        if (!UPLOAD_PATH.test(pathname)) throw new UploadRefused("That file name isn't allowed.");
        if (!siteId || !(await ownsSite(userId, siteId))) throw new UploadRefused("Uploads are for your own saved sites.");
        return {
          allowedContentTypes: [...IMAGE_TYPES],
          maximumSizeInBytes: MAX_IMAGE_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return Response.json(result);
  } catch (error) {
    if (error instanceof UploadRefused) return Response.json({ error: error.message }, { status: 403 });
    await captureServerError(error, { distinctId: userId, simulation: simulation(null, await requestPersonaType()), properties: { where: "image_upload" } });
    return Response.json({ error: "The upload couldn’t start. Try again." }, { status: 500 });
  }
}

class UploadRefused extends Error {}

function parsePayload(payload: string | null): string | null {
  try {
    const { siteId } = JSON.parse(payload ?? "") as { siteId?: unknown };
    return typeof siteId === "string" && /^[a-z0-9]{6,40}$/.test(siteId) ? siteId : null;
  } catch {
    return null;
  }
}
