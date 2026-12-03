import { NextRequest } from "next/server";
import { fieldJson, fieldOptions } from "@/lib/field-cors";
import { fieldIdentity, isReviewPhone, rateLimited } from "@/lib/field-auth";
import { pendingAlertsFor, subscribeStockAlert, unsubscribeStockAlert } from "@/lib/field-stock-alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return fieldOptions();
}

/** Products the signed-in farmer asked to hear about ("Notify me"). */
export async function GET(req: NextRequest) {
  const who = fieldIdentity(req);
  if (!who) return fieldJson({ error: "Unauthorized" }, 401);
  if (who.role !== "farmer") return fieldJson({ productIds: [] });
  try {
    return fieldJson({ productIds: await pendingAlertsFor(who.phone) });
  } catch (err) {
    return fieldJson({ error: err instanceof Error ? err.message : "Could not load" }, 500);
  }
}

/** { productId, remove? }: ask (or stop asking) to be told when an out-of-stock product is back. */
export async function POST(req: NextRequest) {
  const who = fieldIdentity(req);
  if (!who) return fieldJson({ error: "Sign in again." }, 401);
  if (who.role !== "farmer") return fieldJson({ error: "Only farmers can ask for stock alerts." }, 403);
  if (rateLimited(`stock-alert:${who.phone}`, 60, 60 * 60 * 1000)) {
    return fieldJson({ error: "Too many changes. Try again later." }, 429);
  }
  try {
    const body = (await req.json().catch(() => ({}))) as { productId?: unknown; remove?: unknown; language?: unknown };
    const productId = Number(body.productId);
    if (!Number.isInteger(productId) || productId <= 0) return fieldJson({ error: "Unknown product" }, 400);
    if (isReviewPhone(who.phone)) return fieldJson({ ok: true });
    if (body.remove === true) await unsubscribeStockAlert(who.phone, productId);
    else await subscribeStockAlert(who.phone, productId, body.language === "ta" ? "ta" : body.language === "en" ? "en" : null);
    return fieldJson({ ok: true });
  } catch (err) {
    return fieldJson({ error: err instanceof Error ? err.message : "Could not save" }, 400);
  }
}
