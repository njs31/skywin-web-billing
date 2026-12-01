/**
 * Product types, saved as one JSON object in the settings table (productId → type), so no table
 * change was needed. Writes merge in one SQL statement, so two people editing at once don't undo
 * each other. Rules: lib/field-product-type-rules.ts.
 */
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { PRODUCT_TYPES_KEY, cleanProductType, parseProductTypes } from "@/lib/field-product-type-rules";

export async function getProductTypes(): Promise<Map<number, string>> {
  try {
    const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, PRODUCT_TYPES_KEY)).limit(1);
    return parseProductTypes(row?.value);
  } catch (err) {
    console.error("[field-product-types] unreadable:", err instanceof Error ? err.message : err);
    return new Map();
  }
}

/** Sets (or with "" clears) the type of several products at once. */
export async function setProductTypes(changes: Array<{ productId: number; type: string }>) {
  const set: Record<string, string> = {};
  const clear: string[] = [];
  for (const change of changes) {
    if (!Number.isInteger(change.productId) || change.productId <= 0) continue;
    const type = cleanProductType(change.type);
    if (type) set[String(change.productId)] = type;
    else clear.push(String(change.productId));
  }
  if (!Object.keys(set).length && !clear.length) return;
  const patch = JSON.stringify(set);
  const drop = JSON.stringify(clear);
  await db.execute(sql`
    INSERT INTO settings (key, value)
    VALUES (${PRODUCT_TYPES_KEY}, ${patch})
    ON CONFLICT (key) DO UPDATE
    SET value = (
      (CASE WHEN settings.value ~ '^\\s*\\{' THEN settings.value::jsonb ELSE '{}'::jsonb END)
      - ARRAY(SELECT jsonb_array_elements_text(${drop}::jsonb))
      || ${patch}::jsonb
    )::text
  `);
}
