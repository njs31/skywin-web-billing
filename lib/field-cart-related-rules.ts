/**
 * "Related products" shown in the app's cart: one ordered list for every cart, picked on the
 * Field dashboard (/field/related). Saved as a JSON array in the settings table.
 */
export const CART_RELATED_KEY = "field_cart_related";
export const CART_RELATED_MAX = 30;

/** Product ids from the saved setting: positive integers, no repeats, at most CART_RELATED_MAX. */
export function parseRelatedIds(value: string | null | undefined): number[] {
  if (!value) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(value);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const ids: number[] = [];
  for (const item of raw) {
    const id = Number(item);
    if (!Number.isInteger(id) || id <= 0 || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    if (ids.length >= CART_RELATED_MAX) break;
  }
  return ids;
}
