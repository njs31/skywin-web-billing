/**
 * The Field app sells at its own price (field_listed_products.field_price), kept apart from
 * billing's sale rate since Dec 2026. These rules swap that price into a billing product/batch
 * row, so everything downstream (getBatchBillingRate, the offer discount, order pricing) works
 * on the app price without knowing about it.
 */

/** A usable app price: a positive number, or null when none is set (billing's price then applies). */
export function cleanFieldPrice(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

/**
 * The row as the app sees it: sale rate = app price, and no per-batch rate (a batch rate in
 * billing must not override the app price). Rows without an app price are returned unchanged.
 */
export function applyFieldPrice<T extends { saleRate: string | number | null; batchSaleRate?: string | number | null }>(
  row: T,
  fieldPrice: number | null | undefined
): T {
  const price = cleanFieldPrice(fieldPrice);
  if (price == null) return row;
  return { ...row, saleRate: price.toFixed(2), ...("batchSaleRate" in row ? { batchSaleRate: null } : {}) };
}

/** Checks an app price typed on the dashboard (ex-GST rupees). */
export function checkFieldPriceInput(value: unknown): { ok: true; price: number } | { ok: false; error: string } {
  const text = String(value ?? "").trim().replace(/[₹,\s]/g, "");
  if (!text) return { ok: false, error: "Enter a price" };
  const n = Number(text);
  if (!Number.isFinite(n)) return { ok: false, error: "Enter a number" };
  if (n <= 0) return { ok: false, error: "The price must be more than ₹0" };
  if (n > 10_000_000) return { ok: false, error: "That price is too high" };
  return { ok: true, price: Math.round(n * 100) / 100 };
}
