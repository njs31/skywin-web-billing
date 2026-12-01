import { NextRequest } from "next/server";
import { verifyFieldApiKey } from "@/lib/api-auth";
import { fieldJson, fieldOptions } from "@/lib/field-cors";
import { cleanMobile, clientIp, fieldIdentity, rateLimited } from "@/lib/field-auth";
import { priceFieldLines, type FieldLineIn } from "@/lib/field-order-pricing";
import { availableCoupons, priceCoupon } from "@/lib/field-coupons";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return fieldOptions();
}

/**
 * Coupons for a cart (apps from Dec 2026).
 *  - POST {items, farmerPhone?}        → { coupons: CouponOffer[] } the cart can use or nearly use
 *  - POST {items, farmerPhone?, code}  → { ok, code, label, discount } or { ok: false, error }
 * Items are priced by the server, the same way the payment is. Officers pass the farmer's phone
 * (once-per-customer coupons count per farmer); a farmer's own phone comes from their sign-in.
 */
export async function POST(req: NextRequest) {
  if (!(await verifyFieldApiKey(req))) return fieldJson({ error: "Unauthorized" }, 401);
  const who = fieldIdentity(req);
  if (!who) return fieldJson({ error: "Sign in again to use coupons." }, 401);
  if (rateLimited(`coupons:${who.phone || clientIp(req)}`, 60, 10 * 60 * 1000)) {
    return fieldJson({ error: "Too many tries. Wait a few minutes and try again." }, 429);
  }
  try {
    const body = (await req.json()) as { items?: FieldLineIn[]; farmerPhone?: string; code?: string };
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, 40);
    if (!items.length) return fieldJson({ coupons: [] });
    const customerPhone = who.role === "farmer" ? who.phone : cleanMobile(body.farmerPhone);
    const priced = await priceFieldLines(items);
    if (body.code != null) {
      const result = await priceCoupon(String(body.code), priced.lines, customerPhone);
      if (!result.ok) return fieldJson({ ok: false, error: result.error, offer: result.offer ?? null });
      return fieldJson({ ok: true, code: result.coupon.code, label: result.coupon.label, discount: result.discount, offer: result.offer });
    }
    return fieldJson({ coupons: await availableCoupons(priced.lines, customerPhone) });
  } catch (err) {
    return fieldJson({ error: err instanceof Error ? err.message : "Could not check coupons" }, 400);
  }
}
