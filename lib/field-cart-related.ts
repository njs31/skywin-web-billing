/** The cart's "Related products" list (rules: lib/field-cart-related-rules.ts). */
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, settings } from "@/db/schema";
import { CART_RELATED_KEY, parseRelatedIds } from "@/lib/field-cart-related-rules";
import { appVisibleProductIds } from "@/lib/field-listed";

export async function getCartRelatedIds(): Promise<number[]> {
  const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, CART_RELATED_KEY)).limit(1);
  return parseRelatedIds(row?.value);
}

export async function saveCartRelatedIds(ids: number[]) {
  const value = JSON.stringify(parseRelatedIds(JSON.stringify(ids)));
  await db.execute(sql`
    insert into settings (key, value) values (${CART_RELATED_KEY}, ${value})
    on conflict (key) do update set value = excluded.value
  `);
}

/** The list as the app may show it: products still listed, switched on and not in hidden categories. */
export async function visibleCartRelatedIds(): Promise<number[]> {
  const ids = await getCartRelatedIds();
  if (!ids.length) return [];
  const visible = await db
    .select({ productId: products.id })
    .from(products)
    .where(and(inArray(products.id, ids), inArray(products.id, appVisibleProductIds())));
  const ok = new Set(visible.map((row) => row.productId));
  return ids.filter((id) => ok.has(id));
}
