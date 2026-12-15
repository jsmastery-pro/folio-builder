/**
 * Template photos: free Unsplash photos, linked straight from Unsplash's image
 * server (images.unsplash.com is one of the sanitizer's stock photo hosts). The
 * Unsplash License lets anyone use them without asking or paying. Unsplash
 * resizes and crops on the fly from the query string.
 */

const UNSPLASH = "https://images.unsplash.com/";

/**
 * Photos of people. A template start never leaves a stranger's face on someone
 * else's page: these become portrait placeholders until the owner uploads a photo.
 */
export const PORTRAIT_PHOTOS = new Set([
  "photo-1667053508464-eb11b394df83",
  "photo-1772989665252-7cb41ae759cc",
  "photo-1508341591423-4347099e1f19",
  "photo-1674932668403-33398b81c92f",
]);

export function photoUrl(id: string, width: number, height?: number): string {
  return `${UNSPLASH}${id}?w=${width}${height ? `&amp;h=${height}` : ""}&amp;q=80&amp;fit=crop&amp;auto=format`;
}

/** One `<img>`. The first photo on a page passes `eager`; every other one loads lazily. */
export function photo(
  id: string,
  alt: string,
  options: { width?: number; height?: number; className?: string; eager?: boolean } = {},
): string {
  const loading = options.eager ? "" : ' loading="lazy"';
  return `<img src="${photoUrl(id, options.width ?? 1600, options.height)}" alt="${alt}" class="${options.className ?? "h-full w-full object-cover"}"${loading} decoding="async">`;
}

/** True when an `<img>` tag shows one of the portrait photos. */
export function isPortraitPhoto(imgTag: string): boolean {
  const id = imgTag.match(/images\.unsplash\.com\/(photo-[\w-]+)/)?.[1];
  return !!id && PORTRAIT_PHOTOS.has(id);
}
