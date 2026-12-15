/**
 * Image upload rules, shared by the editor (to explain a refusal before uploading)
 * and the upload route (which makes Blob enforce them).
 */

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Photos only. No SVG: it can carry scripts. */
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"] as const;

/** Where uploads go in the store: `images/<name>.<ext>`; Blob adds a random suffix. */
export const UPLOAD_PATH = /^images\/[a-z0-9-]{1,60}\.(jpg|png|webp|gif|avif)$/;

export const EXTENSIONS: Record<(typeof IMAGE_TYPES)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

export function isImageType(type: string): type is (typeof IMAGE_TYPES)[number] {
  return (IMAGE_TYPES as readonly string[]).includes(type);
}
