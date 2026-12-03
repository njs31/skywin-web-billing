"use server";

import { revalidatePath } from "next/cache";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { fieldListedProducts, products } from "@/db/schema";
import { requireFieldAdmin } from "@/lib/actions/auth";
import { canManageBanners } from "@/lib/field-banner-rules";
import { movedOrder, type MoveDirection } from "@/lib/field-catalog-order";
import { CART_RELATED_MAX } from "@/lib/field-cart-related-rules";
import { getCartRelatedIds, saveCartRelatedIds } from "@/lib/field-cart-related";
import { appVisibleProductIds } from "@/lib/field-listed";
import { recordActivity } from "@/lib/queries/activity-logs";
import { searchProductBatches } from "@/lib/queries/products";

async function requireRelatedManager() {
  const user = await requireFieldAdmin();
  if (!canManageBanners(user.role)) throw new Error("Only admins and managers can change related products.");
  return user;
}

const nameOf = (user: { name: string; phone: string | null }) => user.name.trim() || user.phone || "Someone";

export type RelatedRow = {
  productId: number;
  name: string;
  sku: string | null;
  appPrice: number | null;
  stock: number;
  /** False when the app won't show it (switched off, unlisted, or in a hidden category). */
  shown: boolean;
};

export async function fieldRelatedPage() {
  const user = await requireFieldAdmin();
  const ids = await getCartRelatedIds();
  let rows: RelatedRow[] = [];
  if (ids.length) {
    const [found, visible] = await Promise.all([
      db
        .select({
          productId: products.id,
          name: products.name,
          sku: products.sku,
          appPrice: fieldListedProducts.fieldPrice,
          saleRate: products.saleRate,
          stock: products.stockQty,
        })
        .from(products)
        .leftJoin(fieldListedProducts, eq(fieldListedProducts.productId, products.id))
        .where(inArray(products.id, ids)),
      db.select({ productId: products.id }).from(products).where(inArray(products.id, appVisibleProductIds())),
    ]);
    const shown = new Set(visible.map((r) => r.productId));
    const byId = new Map(found.map((r) => [r.productId, r]));
    rows = ids.flatMap((id) => {
      const r = byId.get(id);
      if (!r) return [];
      return [{
        productId: id,
        name: r.name,
        sku: r.sku,
        appPrice: r.appPrice != null ? Number(r.appPrice) : r.saleRate != null ? Number(r.saleRate) : null,
        stock: Number(r.stock) || 0,
        shown: shown.has(id),
      }];
    });
  }
  return { canEdit: canManageBanners(user.role), rows, max: CART_RELATED_MAX };
}

export async function searchRelatedProducts(q: string) {
  await requireFieldAdmin();
  const query = String(q || "").trim().slice(0, 60);
  if (query.length < 2) return [];
  const rows = await searchProductBatches(query, 20, { onlyInStock: false, listedOnly: true });
  const seen = new Set<number>();
  return rows
    .filter((r) => (seen.has(r.productId) ? false : (seen.add(r.productId), true)))
    .map((r) => ({ productId: r.productId, name: r.name, sku: r.sku, stock: Number(r.productStockQty) || 0 }));
}

async function change(next: number[], message: string) {
  const user = await requireRelatedManager();
  await saveCartRelatedIds(next);
  await recordActivity({
    action: "field.related",
    message: `${nameOf(user)} ${message}`,
    entityType: "field_cart_related",
    entityId: 0,
    actor: { id: user.id, name: nameOf(user) },
  }).catch(() => undefined);
  revalidatePath("/field/related");
}

export async function addRelatedProduct(productId: number) {
  await requireRelatedManager();
  const ids = await getCartRelatedIds();
  if (ids.includes(productId)) return;
  if (ids.length >= CART_RELATED_MAX) throw new Error(`The list holds at most ${CART_RELATED_MAX} products. Remove one first.`);
  await change([...ids, productId], `added product #${productId} to the cart's related products`);
}

export async function removeRelatedProduct(productId: number) {
  await requireRelatedManager();
  const ids = await getCartRelatedIds();
  await change(ids.filter((id) => id !== productId), `removed product #${productId} from the cart's related products`);
}

export async function moveRelatedProduct(productId: number, direction: MoveDirection) {
  await requireRelatedManager();
  const next = movedOrder(await getCartRelatedIds(), productId, direction);
  if (next) await change(next, `moved product #${productId} ${direction} in the cart's related products`);
}
