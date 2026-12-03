import { NextRequest } from "next/server";
import { appVisibleProductIds } from "@/lib/field-listed";
import { verifyFieldApiKey } from "@/lib/api-auth";
import { fieldJson, fieldOptions } from "@/lib/field-cors";
import { getFieldCatalogTree } from "@/lib/queries/field-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return fieldOptions();
}

export async function GET(req: NextRequest) {
  if (!(await verifyFieldApiKey(req))) {
    return fieldJson({ error: "Unauthorized" }, 401);
  }
  try {
    const categories = await getFieldCatalogTree();
    // Only products the app shows (Product details → In app, and not only in hidden categories).
    const allowedRows = await appVisibleProductIds();
    const allowed = new Set(allowedRows.map((row) => row.productId));
    return fieldJson({
      // Hidden categories and subcategories (Catalog → Show in app) are left out.
      categories: categories.filter((category) => !category.hidden).map((category) => ({
        id: category.slug,
        title: category.title,
        queries: category.queries,
        iconKey: category.iconKey,
        iconUri: category.iconUri,
        subs: category.subs.filter((sub) => !sub.hidden).map((sub) => ({
          id: sub.slug,
          title: sub.title,
          queries: sub.queries,
          match: sub.matchTerms,
          iconKey: sub.iconKey,
          iconUri: sub.iconUri,
          iconTint: sub.iconTint,
          productIds: sub.productIds.filter((id) => allowed.has(id)),
        })),
      })),
    });
  } catch (err) {
    return fieldJson({ error: err instanceof Error ? err.message : "Catalog failed" }, 500);
  }
}
