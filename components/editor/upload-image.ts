"use client";

import { upload } from "@vercel/blob/client";

import { blobHost } from "@/lib/site/sanitize";
import { EXTENSIONS, isImageType, MAX_IMAGE_BYTES } from "@/lib/uploads";

/** Photos wider or taller than this are scaled down before upload, so pages stay fast. */
const MAX_SIDE = 2400;

/** A refusal or failure, with a message to show as is. */
export class UploadError extends Error {
  override name = "UploadError";
}

/**
 * Uploads an image to our Blob store for a saved site and returns its public URL.
 * Only JPG, PNG, WebP, GIF and AVIF up to 4 MB; the upload route makes Blob
 * enforce the same rules.
 */
export async function uploadImage(file: File, siteId: string, onProgress?: (percent: number) => void): Promise<string> {
  if (!isImageType(file.type)) throw new UploadError("Choose a JPG, PNG, WebP, GIF or AVIF image.");
  if (file.size > MAX_IMAGE_BYTES) throw new UploadError("That image is over 4 MB. Choose a smaller one.");

  const body = await shrink(file);
  const type = isImageType(body.type) ? body.type : file.type;
  const name = file.name
    .replace(/\.[^.]*$/, "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "image";

  let url: string;
  try {
    const result = await upload(`images/${name}.${EXTENSIONS[type as keyof typeof EXTENSIONS]}`, body, {
      access: "public",
      handleUploadUrl: "/api/uploads",
      clientPayload: JSON.stringify({ siteId }),
      contentType: type,
      onUploadProgress: ({ percentage }) => onProgress?.(percentage),
    });
    url = result.url;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/your own saved sites/.test(message)) throw new UploadError("Uploads are for your own saved sites.");
    throw new UploadError("The upload didn’t work. Check your connection and try again.");
  }

  // The page only shows uploads from our own store; anything else would be removed when saved.
  if (new URL(url).hostname !== blobHost()) {
    throw new UploadError("Uploads aren’t set up on this server yet.");
  }
  return url;
}

/** Scales a large photo down to MAX_SIDE and re-encodes it as WebP. GIFs keep their animation. */
async function shrink(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new UploadError("That image couldn’t be read. Try another file.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1) {
    bitmap.close();
    return file;
  }
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.convertToBlob({ type: "image/webp", quality: 0.86 });
}
