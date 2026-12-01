/**
 * Coupon codes stored in field_coupons; rules in lib/field-coupon-rules.ts.
 * Used by the dashboard (app/field/coupons), the app API (app/api/field/coupons) and the
 * payment routes, which always price the coupon again on the server.
 */
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  fieldCategories,
  fieldCouponRedemptions,
  fieldCoupons,
  fieldSubcategories,
  fieldSubcategoryProducts,
} from "@/db/schema";
import {
  cleanCouponCode,
  couponDiscount,
  couponReasonText,
  type Coupon,
  type CouponForm,
  type CouponLine,
  type CouponResult,
} from "@/lib/field-coupon-rules";
import { getRazorpayOrder } from "@/lib/payments/razorpay";

type Row = typeof fieldCoupons.$inferSelect;

const num = (v: unknown) => (v == null ? null : Number(v));

export function couponFromRow(row: Row): Coupon {
  return {
    id: row.id,
    code: row.code,
    label: row.label,
    kind: row.kind === "flat" ? "flat" : "percent",
    value: Number(row.value) || 0,
    minCart: Number(row.minCart) || 0,
    maxDiscount: num(row.maxDiscount),
    categorySlugs: row.categorySlugs ?? [],
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    maxUses: row.maxUses,
    oncePerCustomer: row.oncePerCustomer,
    active: row.active,
  };
}

const phone10 = (phone: string | null | undefined) => String(phone || "").replace(/\D/g, "").slice(-10);

/** Every coupon with how many orders used it (dashboard list). */
export async function listCoupons() {
  const rows = await db
    .select({
      coupon: fieldCoupons,
      // Table name spelled out: Drizzle prints a bare "id" in a one-table query, which would mean r.id here.
      uses: sql<number>`(select count(*)::int from field_coupon_redemptions r where r.coupon_id = "field_coupons"."id")`,
      saved: sql<string>`(select coalesce(sum(r.discount), 0)::text from field_coupon_redemptions r where r.coupon_id = "field_coupons"."id")`,
    })
    .from(fieldCoupons)
    .orderBy(desc(fieldCoupons.active), desc(fieldCoupons.createdAt));
  return rows.map((r) => ({ ...couponFromRow(r.coupon), uses: Number(r.uses) || 0, saved: Number(r.saved) || 0 }));
}

export async function codeTaken(code: string, exceptId?: number | null) {
  const [row] = await db
    .select({ id: fieldCoupons.id })
    .from(fieldCoupons)
    .where(sql`upper(${fieldCoupons.code}) = ${code.toUpperCase()}`)
    .limit(1);
  return !!row && row.id !== exceptId;
}

export async function saveCoupon(id: number | null, form: CouponForm, actor: string) {
  const values = {
    code: form.code,
    label: form.label,
    kind: form.kind,
    value: String(form.value),
    minCart: String(form.minCart),
    maxDiscount: form.maxDiscount == null ? null : String(form.maxDiscount),
    categorySlugs: form.categorySlugs,
    startsAt: form.startsAt,
    endsAt: form.endsAt,
    maxUses: form.maxUses,
    oncePerCustomer: form.oncePerCustomer,
    active: form.active,
    updatedAt: new Date(),
  };
  if (id) {
    await db.update(fieldCoupons).set(values).where(eq(fieldCoupons.id, id));
    return id;
  }
  const [row] = await db
    .insert(fieldCoupons)
    .values({ ...values, createdBy: actor })
    .returning({ id: fieldCoupons.id });
  return row.id;
}

export async function setCouponActive(id: number, active: boolean) {
  await db.update(fieldCoupons).set({ active, updatedAt: new Date() }).where(eq(fieldCoupons.id, id));
}

export async function deleteCoupon(id: number) {
  await db.delete(fieldCoupons).where(eq(fieldCoupons.id, id));
}

/** Of these products, the ones listed in any of these Field categories. */
export async function productsInCategories(slugs: string[], productIds: number[]) {
  if (!slugs.length || !productIds.length) return new Set<number>();
  const rows = await db
    .selectDistinct({ productId: fieldSubcategoryProducts.productId })
    .from(fieldSubcategoryProducts)
    .innerJoin(fieldSubcategories, eq(fieldSubcategories.id, fieldSubcategoryProducts.subcategoryId))
    .innerJoin(fieldCategories, eq(fieldCategories.id, fieldSubcategories.categoryId))
    .where(and(inArray(fieldCategories.slug, slugs), inArray(fieldSubcategoryProducts.productId, productIds)));
  return new Set(rows.map((r) => r.productId));
}

async function usageOf(couponIds: number[], phone: string) {
  const out = new Map<number, { total: number; byCustomer: number }>();
  if (!couponIds.length) return out;
  const rows = await db
    .select({
      couponId: fieldCouponRedemptions.couponId,
      total: sql<number>`count(*)::int`,
      mine: sql<number>`count(*) filter (where right(regexp_replace(coalesce(${fieldCouponRedemptions.phone}, ''), '\\D', '', 'g'), 10) = ${phone || "-"})::int`,
    })
    .from(fieldCouponRedemptions)
    .where(inArray(fieldCouponRedemptions.couponId, couponIds))
    .groupBy(fieldCouponRedemptions.couponId);
  for (const r of rows) out.set(r.couponId, { total: Number(r.total) || 0, byCustomer: Number(r.mine) || 0 });
  return out;
}

export type CouponOffer = {
  code: string;
  label: string;
  kind: "percent" | "flat";
  value: number;
  minCart: number;
  maxDiscount: number | null;
  endsAt: string | null;
  /** Rupees off this cart, when it applies now. */
  discount: number;
  applies: boolean;
  /** Why it doesn't apply yet (e.g. "Add ₹54 more"). */
  reason: string | null;
  short: number | null;
};

function offerFrom(coupon: Coupon, result: CouponResult): CouponOffer {
  return {
    code: coupon.code,
    label: coupon.label,
    kind: coupon.kind,
    value: coupon.value,
    minCart: coupon.minCart,
    maxDiscount: coupon.maxDiscount,
    endsAt: coupon.endsAt ? coupon.endsAt.toISOString() : null,
    discount: result.ok ? result.discount : 0,
    applies: result.ok,
    reason: result.ok ? null : couponReasonText(result),
    short: !result.ok && result.short != null ? result.short : null,
  };
}

/**
 * Coupons to list in the cart: the ones that apply now, and the ones that would apply with a
 * bigger cart. Switched-off, expired, used-up and not-for-these-products coupons are left out.
 */
export async function availableCoupons(lines: CouponLine[], customerPhone: string, now = new Date()) {
  const rows = await db.select().from(fieldCoupons).where(eq(fieldCoupons.active, true));
  const coupons = rows.map(couponFromRow).filter((c) => (!c.startsAt || c.startsAt <= now) && (!c.endsAt || c.endsAt >= now));
  if (!coupons.length) return [];
  const ids = lines.map((l) => l.productId);
  const usage = await usageOf(coupons.map((c) => c.id), phone10(customerPhone));
  const offers: CouponOffer[] = [];
  for (const coupon of coupons) {
    const eligible = await productsInCategories(coupon.categorySlugs, ids);
    const result = couponDiscount(coupon, lines, eligible, now, usage.get(coupon.id));
    if (result.ok || result.reason === "belowMinimum") offers.push(offerFrom(coupon, result));
  }
  return offers.sort((a, b) => Number(b.applies) - Number(a.applies) || b.discount - a.discount || a.minCart - b.minCart);
}

/** One code checked against a cart, for the app's code box and the payment check. */
export async function priceCoupon(rawCode: string, lines: CouponLine[], customerPhone: string, now = new Date()) {
  const code = cleanCouponCode(rawCode);
  if (!code) return { ok: false as const, error: "Enter a coupon code." };
  const [row] = await db
    .select()
    .from(fieldCoupons)
    .where(sql`upper(${fieldCoupons.code}) = ${code}`)
    .limit(1);
  if (!row) return { ok: false as const, error: "This coupon code is not valid." };
  const coupon = couponFromRow(row);
  const eligible = await productsInCategories(coupon.categorySlugs, lines.map((l) => l.productId));
  const usage = await usageOf([coupon.id], phone10(customerPhone));
  const result = couponDiscount(coupon, lines, eligible, now, usage.get(coupon.id));
  if (!result.ok) return { ok: false as const, error: couponReasonText(result), offer: offerFrom(coupon, result) };
  return { ok: true as const, coupon, discount: result.discount, eligible, offer: offerFrom(coupon, result) };
}

/**
 * For billing a paid order: the coupon and its eligible products, even if it was switched off
 * after the customer paid (the discount they paid with is kept).
 */
export async function couponForBilling(rawCode: string, productIds: number[]) {
  const code = cleanCouponCode(rawCode);
  if (!code) return null;
  const [row] = await db
    .select()
    .from(fieldCoupons)
    .where(sql`upper(${fieldCoupons.code}) = ${code}`)
    .limit(1);
  if (!row) return { coupon: null, eligible: new Set(productIds) };
  const coupon = couponFromRow(row);
  return { coupon, eligible: await productsInCategories(coupon.categorySlugs, productIds) };
}

/** Records that an order used a coupon (once per order). */
export async function recordRedemption(input: { couponId: number; orderId: string; phone: string; discount: number }) {
  await db
    .insert(fieldCouponRedemptions)
    .values({ couponId: input.couponId, orderId: input.orderId, phone: phone10(input.phone), discount: String(input.discount) })
    .onConflictDoNothing();
}

/** Coupon notes carried on the Razorpay order (and copied onto an officer's UPI QR). */
export function couponFromNotes(notes: Record<string, string> | null | undefined) {
  const code = cleanCouponCode(notes?.coupon);
  const off = Number(notes?.couponOff);
  if (!code || !Number.isFinite(off) || off <= 0) return null;
  return { code, discount: off };
}

/** The coupon on the Razorpay order the server priced, if any. */
export async function couponOnRazorpayOrder(razorpayOrderId: string | null | undefined) {
  if (!razorpayOrderId) return null;
  try {
    const order = (await getRazorpayOrder(razorpayOrderId)) as { notes?: Record<string, string> | unknown[] };
    return couponFromNotes(order.notes && !Array.isArray(order.notes) ? order.notes : {});
  } catch (err) {
    console.warn("[field-coupons] could not read Razorpay order", razorpayOrderId, err instanceof Error ? err.message : err);
    return null;
  }
}
