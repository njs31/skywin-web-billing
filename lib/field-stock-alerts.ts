/**
 * "Notify me" back-in-stock alerts (farmers). Rules: lib/field-stock-alert-rules.ts.
 * POST /api/field/stock-alerts/run (called by a crontab on the server every 10 minutes)
 * pushes to everyone waiting on a product that has stock again, once.
 */
import { and, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { fieldStockAlerts, products } from "@/db/schema";
import { alertsToSend, MAX_ALERTS_PER_PHONE } from "@/lib/field-stock-alert-rules";
import { notifyPhones, pushCopy } from "@/lib/field-push";
import { heldTotals } from "@/lib/stock-holds";
import { listProductBatchesByIds } from "@/lib/queries/products";

const waiting = isNull(fieldStockAlerts.notifiedAt);

/** Product ids this phone is waiting on. */
export async function pendingAlertsFor(phone: string) {
  const rows = await db
    .select({ productId: fieldStockAlerts.productId })
    .from(fieldStockAlerts)
    .where(and(eq(fieldStockAlerts.phone, phone), waiting));
  return rows.map((row) => row.productId);
}

export async function subscribeStockAlert(phone: string, productId: number, language: string | null) {
  const [product] = await db.select({ id: products.id }).from(products).where(eq(products.id, productId)).limit(1);
  if (!product) throw new Error("Unknown product");
  const [{ n }] = await db.select({ n: count() }).from(fieldStockAlerts).where(and(eq(fieldStockAlerts.phone, phone), waiting));
  if (Number(n) >= MAX_ALERTS_PER_PHONE) throw new Error("You're already waiting on many products. Remove some first.");
  await db.execute(sql`
    insert into field_stock_alerts (product_id, phone, language)
    values (${productId}, ${phone}, ${language})
    on conflict (product_id, phone) where notified_at is null do nothing
  `);
}

export async function unsubscribeStockAlert(phone: string, productId: number) {
  await db
    .delete(fieldStockAlerts)
    .where(and(eq(fieldStockAlerts.phone, phone), eq(fieldStockAlerts.productId, productId), waiting));
}

/** How many farmers are waiting on a product (Field dashboard). */
export async function waitingAlertCount(productId: number) {
  const [{ n }] = await db
    .select({ n: count() })
    .from(fieldStockAlerts)
    .where(and(eq(fieldStockAlerts.productId, productId), waiting));
  return Number(n) || 0;
}

/** Sends every due alert once. Returns how many pushes went out. */
export async function sendBackInStockAlerts() {
  const pending = await db
    .select({ id: fieldStockAlerts.id, productId: fieldStockAlerts.productId, phone: fieldStockAlerts.phone })
    .from(fieldStockAlerts)
    .where(waiting)
    .limit(5000);
  if (!pending.length) return { sent: 0, waiting: 0 };

  const ids = [...new Set(pending.map((a) => a.productId))];
  // Only products the app shows (listed, switched on, not in a hidden category).
  const rows = await listProductBatchesByIds(ids, { visibleOnly: true });
  const held = await heldTotals(ids);
  const available = new Map<number, number>();
  const names = new Map<number, string>();
  for (const row of rows) {
    if (available.has(row.productId)) continue;
    const left = (Number(row.productStockQty) || 0) - (held.byProduct.get(row.productId) ?? 0);
    available.set(row.productId, Math.max(0, left));
    names.set(row.productId, row.name);
  }
  const due = alertsToSend(pending, available);
  if (!due.length) return { sent: 0, waiting: pending.length };

  // Claim first, so two runs at once can't both push.
  const claimed = await db
    .update(fieldStockAlerts)
    .set({ notifiedAt: new Date() })
    .where(and(inArray(fieldStockAlerts.id, due.map((a) => a.id)), waiting))
    .returning({ productId: fieldStockAlerts.productId, phone: fieldStockAlerts.phone });

  const byProduct = new Map<number, string[]>();
  for (const alert of claimed) byProduct.set(alert.productId, [...(byProduct.get(alert.productId) ?? []), alert.phone]);
  for (const [productId, phones] of byProduct) {
    await notifyPhones(phones, pushCopy.backInStock(productId, names.get(productId) ?? "Your product"));
  }
  return { sent: claimed.length, waiting: pending.length - claimed.length };
}
