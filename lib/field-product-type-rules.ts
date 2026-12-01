/**
 * Product "Type" (Raja, 1 Dec 2026): a short label such as INSECTICIDES or HERBICIDES that the
 * SkyWin team sets per product on the Field dashboard. The app shows every type in use as a
 * side-scrolling filter on the category page; a type narrows the products of the subcategory.
 * Pure rules (tests: lib/field-product-type-rules.test.ts).
 */
export const PRODUCT_TYPES_KEY = "field_product_types";
export const MAX_TYPE_LENGTH = 40;

/** Trimmed, single-spaced, upper case (the product sheet is upper case); "" means no type. */
export function cleanProductType(value: unknown): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase()
    .slice(0, MAX_TYPE_LENGTH);
}

/** productId → type from the saved JSON object ({"1494": "INSECTICIDES"}); bad entries dropped. */
export function parseProductTypes(raw: string | null | undefined): Map<number, string> {
  const map = new Map<number, string>();
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    return map;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return map;
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const id = Number(key);
    const type = cleanProductType(value);
    if (Number.isInteger(id) && id > 0 && type) map.set(id, type);
  }
  return map;
}

/** The distinct types, A to Z. */
export function typesInUse(map: Map<number, string>, onlyIds?: Iterable<number>): string[] {
  const ids = onlyIds ? new Set(onlyIds) : null;
  const set = new Set<string>();
  for (const [id, type] of map) if (!ids || ids.has(id)) set.add(type);
  return [...set].sort((a, b) => a.localeCompare(b));
}
