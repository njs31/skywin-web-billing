import { NextRequest } from "next/server";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { fieldListedProducts, fieldProductDetails } from "@/db/schema";
import { verifyFieldApiKey } from "@/lib/api-auth";
import { fieldJson, fieldOptions } from "@/lib/field-cors";
import { getBatchBillingRate, inclusiveSalePrice } from "@/lib/gst";
import { catalogProductIdsForQuery } from "@/lib/field-catalog-match";
import { getFieldCatalogTree } from "@/lib/queries/field-catalog";
import { fieldImageUrl } from "@/lib/queries/field-product-details";
import { heldTotals } from "@/lib/stock-holds";
import { getProductTypes } from "@/lib/field-product-types";
import { variantsForProducts } from "@/lib/field-variants";
import { withFieldPrices } from "@/lib/field-price";
import { listDiscountedOffers, listProductBatchesByIds, searchProductBatches, type ProductBatchSearchResult } from "@/lib/queries/products";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return fieldOptions();
}

export async function GET(req: NextRequest) {
  if (!(await verifyFieldApiKey(req))) {
    return fieldJson({ error: "Unauthorized" }, 401);
  }

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const ids = [...new Set((url.searchParams.get("ids") || "").split(",").map((part) => Number(part.trim())).filter((id) => Number.isInteger(id) && id > 0))].slice(0, 400);
  const offers = url.searchParams.get("offers") === "1";
  const allOffers = offers && url.searchParams.get("all") === "1";
  const limit = allOffers
    ? Math.min(2000, Math.max(1, Number(url.searchParams.get("limit")) || 2000))
    : Math.min(40, Math.max(1, Number(url.searchParams.get("limit")) || (offers ? 40 : 20)));

  if (!q && !offers && ids.length === 0) {
    return fieldJson({ products: [] });
  }

  try {
    const categoryIds = !ids.length && !offers && q ? catalogProductIdsForQuery(await getFieldCatalogTree(), q) : null;
    const billingRows = ids.length
      ? await listProductBatchesByIds(ids, { visibleOnly: true })
      : categoryIds
        ? (await listProductBatchesByIds(categoryIds, { visibleOnly: true })).slice(0, Math.max(limit, 40))
      : offers
        ? await listDiscountedOffers(limit, { inStockOnly: !allOffers, listedOnly: true })
        : await searchProductBatches(q, limit, { onlyInStock: false, listedOnly: true });
    // The app sells at its own price (set on the Field dashboard), not billing's.
    const rows = await withFieldPrices(billingRows);
    const images = await productImages(rows.map((row) => row.productId));
    const shipping = await productShipping(rows.map((row) => row.productId));
    // Units other customers are paying for right now are not on offer.
    const held = await heldTotals([...new Set(rows.map((row) => row.productId))]);
    // Type set on the Field dashboard (the app filters a subcategory by it); null when not set.
    const types = await getProductTypes();
    // Size group (apps from Dec 2026 show one card with size buttons); null when not grouped.
    const variants = await variantsForProducts(rows.map((row) => row.productId));
    return fieldJson({
      products: rows.map((row) => ({
        ...lessHeld(toFieldBatch(row, images.get(row.productId) ?? null, shipping.get(row.productId), offers), row, held),
        productType: types.get(row.productId) ?? null,
        variant: variants.get(row.productId) ?? null,
      })),
    });
  } catch (err) {
    return fieldJson(
      { error: err instanceof Error ? err.message : "Search failed" },
      500
    );
  }
}

async function productImages(productIds: number[]) {
  const map = new Map<number, string | null>();
  if (productIds.length === 0) return map;
  const rows = await db
    .select({
      productId: fieldProductDetails.productId,
      images: fieldProductDetails.images,
    })
    .from(fieldProductDetails)
    .where(inArray(fieldProductDetails.productId, productIds));
  for (const row of rows) {
    const image = row.images.map(fieldImageUrl).find((src) => src && !/images\.unsplash\.com/i.test(src)) ?? null;
    map.set(row.productId, image);
  }
  return map;
}

async function productShipping(productIds: number[]) {
  const map = new Map<number, { weightGrams: number | null; lengthCm: number | null; widthCm: number | null; heightCm: number | null }>();
  const ids = [...new Set(productIds)];
  if (!ids.length) return map;
  const rows = await db
    .select({
      productId: fieldListedProducts.productId,
      weightGrams: fieldListedProducts.weightGrams,
      lengthCm: fieldListedProducts.lengthCm,
      widthCm: fieldListedProducts.widthCm,
      heightCm: fieldListedProducts.heightCm,
    })
    .from(fieldListedProducts)
    .where(inArray(fieldListedProducts.productId, ids));
  for (const row of rows) {
    map.set(row.productId, {
      weightGrams: row.weightGrams,
      lengthCm: row.lengthCm == null ? null : Number(row.lengthCm),
      widthCm: row.widthCm == null ? null : Number(row.widthCm),
      heightCm: row.heightCm == null ? null : Number(row.heightCm),
    });
  }
  return map;
}

function toFieldBatch(
  row: ProductBatchSearchResult,
  image: string | null,
  ship: { weightGrams: number | null; lengthCm: number | null; widthCm: number | null; heightCm: number | null } | undefined,
  applyDiscount: boolean
) {
  const discountPercent = Number(row.discountPercent) || 0;
  const listRate = applyDiscount ? Number(row.saleRate) || 0 : getBatchBillingRate(row, "retail");
  const rate = applyDiscount
    ? Math.round(listRate * (1 - discountPercent / 100) * 100) / 100
    : listRate;
  const gst = Number(row.gstRate) || 0;
  const price = inclusiveSalePrice(rate, gst);
  const listPrice = inclusiveSalePrice(listRate, gst);
  const stock = applyDiscount
    ? Number(row.productStockQty) || 0
    : Number(row.batchId != null ? row.batchQty : row.productStockQty) || 0;
  return {
    ...row,
    rate,
    price,
    listPrice,
    discountPercent,
    image,
    stock,
    weightGrams: ship?.weightGrams ?? null,
    lengthCm: ship?.lengthCm ?? null,
    widthCm: ship?.widthCm ?? null,
    heightCm: ship?.heightCm ?? null,
    lineKey: `${row.productId}-${row.batchId ?? "none"}`,
  };
}

/** Stock a buyer can still take: the row's stock less what checkouts in progress hold. */
function lessHeld<T extends { stock: number }>(
  batch: T,
  row: ProductBatchSearchResult,
  held: { byProduct: Map<number, number>; byBatch: Map<number, number> }
): T {
  const onProduct = held.byProduct.get(row.productId) ?? 0;
  if (!onProduct) return batch;
  const productLeft = (Number(row.productStockQty) || 0) - onProduct;
  const batchLeft = row.batchId != null ? (Number(row.batchQty) || 0) - (held.byBatch.get(row.batchId) ?? 0) : productLeft;
  const stock = Math.max(0, Math.min(batch.stock, productLeft, batchLeft));
  return { ...batch, stock };
}
