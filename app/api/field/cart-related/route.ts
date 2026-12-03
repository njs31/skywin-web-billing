import { NextRequest } from "next/server";
import { verifyFieldApiKey } from "@/lib/api-auth";
import { fieldJson, fieldOptions } from "@/lib/field-cors";
import { visibleCartRelatedIds } from "@/lib/field-cart-related";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return fieldOptions();
}

/**
 * Product ids for the cart's "Related products" row, in the order set on the Field dashboard.
 * Not cached, so a change on the dashboard shows the next time a cart opens. The app prices and
 * stocks them through /api/field/product-batches?ids=.
 */
export async function GET(req: NextRequest) {
  if (!(await verifyFieldApiKey(req))) return fieldJson({ error: "Unauthorized" }, 401);
  try {
    return fieldJson({ ids: await visibleCartRelatedIds() });
  } catch (err) {
    return fieldJson({ error: err instanceof Error ? err.message : "Could not load" }, 500);
  }
}
