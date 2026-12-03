/**
 * Field app prices (field_listed_products.field_price). Billing's own price stays in
 * products.sale_rate and is never written from the Field side. Rules: lib/field-price-rules.ts.
 */
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { fieldListedProducts } from "@/db/schema";
import { applyFieldPrice, cleanFieldPrice } from "@/lib/field-price-rules";

/** productId → app price, for products that have one. */
export async function fieldPrices(productIds: number[]): Promise<Map<number, number>> {
  const ids = [...new Set(productIds.filter((id) => Number.isInteger(id) && id > 0))];
  const map = new Map<number, number>();
  if (!ids.length) return map;
  const rows = await db
    .select({ productId: fieldListedProducts.productId, price: fieldListedProducts.fieldPrice })
    .from(fieldListedProducts)
    .where(inArray(fieldListedProducts.productId, ids));
  for (const row of rows) {
    const price = cleanFieldPrice(row.price);
    if (price != null) map.set(row.productId, price);
  }
  return map;
}

/** Billing product/batch rows re-priced at the app price. */
export async function withFieldPrices<
  T extends { productId: number; saleRate: string | number | null; batchSaleRate?: string | number | null },
>(rows: T[]): Promise<T[]> {
  if (!rows.length) return rows;
  const prices = await fieldPrices(rows.map((row) => row.productId));
  return rows.map((row) => applyFieldPrice(row, prices.get(row.productId)));
}

/**
 * SQL for a product's app price, falling back to billing's sale rate when none is set. Columns are
 * spelled out because Drizzle prints them bare inside one-table selects.
 */
export const fieldPriceSql = sql<string>`coalesce((select nullif(fl.field_price, 0) from field_listed_products fl where fl.product_id = "products"."id"), "products"."sale_rate")`;

/** Sets the app price of one product (it must be listed for the app). */
export async function setFieldPrice(productId: number, price: number) {
  const updated = await db
    .update(fieldListedProducts)
    .set({ fieldPrice: price.toFixed(2) })
    .where(eq(fieldListedProducts.productId, productId))
    .returning({ productId: fieldListedProducts.productId });
  return updated.length > 0;
}

/**
 * Gives newly listed products their first app price, copied from billing (sale rate, else the
 * highest batch rate). Products that already have one keep it.
 */
export async function copyBillingPriceToField(productIds?: number[]) {
  const ids = productIds ? [...new Set(productIds.filter((id) => Number.isInteger(id) && id > 0))] : null;
  if (ids && !ids.length) return;
  await db.execute(sql`
    update field_listed_products l
    set field_price = coalesce(
      nullif(p.sale_rate, 0),
      (select max(b.sale_rate) from product_batches b where b.product_id = p.id and b.sale_rate > 0),
      0
    )
    from products p
    where p.id = l.product_id
      and l.field_price is null
      ${ids ? sql`and l.product_id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})` : sql``}
  `);
}
