/**
 * Picks the image to show for a dish or category.
 *
 * Images uploaded from the admin panel are stored either inline (data:image/... — Firebase
 * Storage is not enabled) or as https URLs, and always win. Older records store paths such as
 * "/images/menu/x.webp" that do not exist in /public, so for those the site keeps using its
 * bundled photo (`fallback`).
 */
export function pickDishImage(storedImage: string | undefined | null, fallback: string): string {
  const image = (storedImage ?? "").trim();
  return /^https:\/\//i.test(image) || /^data:image\/(webp|jpeg|png);base64,/i.test(image) ? image : fallback;
}
