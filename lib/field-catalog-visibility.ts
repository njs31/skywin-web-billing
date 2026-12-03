/**
 * Hiding whole categories/subcategories from the Field app (Dec 2026). A product is hidden by the
 * catalogue when it is pinned to at least one subcategory and every one of those is hidden (or
 * sits in a hidden category). A product in any visible subcategory stays visible; products not
 * pinned anywhere are unaffected. The SQL version lives in lib/field-listed.ts.
 */
export type CatalogMembership = { subHidden: boolean; categoryHidden: boolean };

export function hiddenByCatalog(memberships: CatalogMembership[]) {
  if (!memberships.length) return false;
  return memberships.every((m) => m.subHidden || m.categoryHidden);
}
