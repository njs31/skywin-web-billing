/**
 * Coupon codes for Field app carts (Raja, Demo Day 1 Dec 2026). Pure rules shared by the
 * dashboard, the app API, the payment check and tests (lib/field-coupon-rules.test.ts).
 *
 *  - A coupon takes a percentage or a flat amount off the products in the categories it is
 *    switched on for. Other products in the cart are not discounted.
 *  - The cart's products (GST included, before delivery) must reach the minimum cart value.
 *  - A percentage is capped by the maximum discount; any discount is capped by what the
 *    eligible products cost. Discounts are whole rupees.
 *  - Optional: start and end dates, a total number of uses, and once per customer.
 */

export type CouponKind = "percent" | "flat";

export type Coupon = {
  id: number;
  code: string;
  label: string;
  kind: CouponKind;
  value: number;
  minCart: number;
  maxDiscount: number | null;
  categorySlugs: string[];
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  oncePerCustomer: boolean;
  active: boolean;
};

/** A cart line priced by the server: rate is before GST. */
export type CouponLine = { productId: number; qty: number; rate: number; gstRate: number };

export type CouponUsage = { total: number; byCustomer: number };

export type CouponReason =
  | "off"
  | "notStarted"
  | "expired"
  | "usedUp"
  | "alreadyUsed"
  | "belowMinimum"
  | "noEligible";

export type CouponResult =
  | { ok: true; discount: number; eligibleTotal: number; cartTotal: number }
  | { ok: false; reason: CouponReason; cartTotal: number; eligibleTotal: number; short?: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

/** GST-inclusive price of a line, the way the app shows it. */
export function lineTotal(line: CouponLine) {
  const rate = Number(line.rate) || 0;
  const gst = Number(line.gstRate) || 0;
  const each = gst > 0 ? round2(rate * (1 + gst / 100)) : rate;
  return round2(each * (Number(line.qty) || 0));
}

export function cleanCouponCode(raw: unknown) {
  return String(raw ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 24);
}

/** What a coupon takes off this cart, or why it doesn't apply. */
export function couponDiscount(
  coupon: Coupon,
  lines: CouponLine[],
  eligibleIds: ReadonlySet<number>,
  now: Date,
  usage: CouponUsage = { total: 0, byCustomer: 0 }
): CouponResult {
  const cartTotal = round2(lines.reduce((sum, l) => sum + lineTotal(l), 0));
  const eligibleTotal = round2(lines.filter((l) => eligibleIds.has(l.productId)).reduce((sum, l) => sum + lineTotal(l), 0));
  const no = (reason: CouponReason, short?: number): CouponResult => ({ ok: false, reason, cartTotal, eligibleTotal, short });
  if (!coupon.active) return no("off");
  if (coupon.startsAt && coupon.startsAt.getTime() > now.getTime()) return no("notStarted");
  if (coupon.endsAt && coupon.endsAt.getTime() < now.getTime()) return no("expired");
  if (coupon.maxUses != null && usage.total >= coupon.maxUses) return no("usedUp");
  if (coupon.oncePerCustomer && usage.byCustomer > 0) return no("alreadyUsed");
  if (eligibleTotal <= 0) return no("noEligible");
  if (cartTotal < coupon.minCart) return no("belowMinimum", Math.ceil(coupon.minCart - cartTotal));
  let discount = coupon.kind === "percent" ? (eligibleTotal * coupon.value) / 100 : coupon.value;
  if (coupon.maxDiscount != null && coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.floor(Math.min(discount, eligibleTotal));
  if (discount <= 0) return no("noEligible");
  return { ok: true, discount, eligibleTotal, cartTotal };
}

/**
 * Spreads a GST-inclusive discount over the eligible lines in proportion to their price, and
 * turns each share into the before-GST amount the invoice line takes off (sale_items
 * discountType "value"). The last eligible line takes the rounding remainder.
 */
export function splitCouponDiscount(discount: number, lines: CouponLine[], eligibleIds: ReadonlySet<number>) {
  const eligible = lines.map((l, i) => ({ l, i })).filter(({ l }) => eligibleIds.has(l.productId) && lineTotal(l) > 0);
  const total = eligible.reduce((sum, { l }) => sum + lineTotal(l), 0);
  const off = new Array<number>(lines.length).fill(0);
  if (discount <= 0 || total <= 0) return off;
  const capped = Math.min(discount, total);
  let given = 0;
  eligible.forEach(({ l, i }, n) => {
    const share = n === eligible.length - 1 ? round2(capped - given) : round2((capped * lineTotal(l)) / total);
    given = round2(given + share);
    const gst = Number(l.gstRate) || 0;
    // Never more than the line's own before-GST value.
    off[i] = Math.min(round2(l.rate * l.qty), round2(gst > 0 ? share / (1 + gst / 100) : share));
  });
  return off;
}

const MAX_LABEL = 60;
const MAX_VALUE = 100000;

export type CouponInput = {
  code?: unknown;
  label?: unknown;
  kind?: unknown;
  value?: unknown;
  minCart?: unknown;
  maxDiscount?: unknown;
  categorySlugs?: unknown;
  startsAt?: unknown;
  endsAt?: unknown;
  maxUses?: unknown;
  oncePerCustomer?: unknown;
  active?: unknown;
};

export type CouponForm = Omit<Coupon, "id">;

function money(raw: unknown): number | null {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) ? round2(n) : NaN;
}

function day(raw: unknown, endOfDay: boolean): Date | null | "bad" {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  // Dates from the dashboard are plain days (yyyy-mm-dd) in India time.
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const d = new Date(`${text}T${endOfDay ? "23:59:59" : "00:00:00"}+05:30`);
    return Number.isNaN(d.getTime()) ? "bad" : d;
  }
  const d = new Date(text);
  return Number.isNaN(d.getTime()) ? "bad" : d;
}

/** Checks what the dashboard sends. Returns the clean coupon or the problems. */
export function checkCoupon(input: CouponInput): { value: CouponForm | null; errors: string[] } {
  const errors: string[] = [];
  const code = cleanCouponCode(input.code);
  if (code.length < 3) errors.push("Code needs at least 3 letters or numbers.");
  const label = String(input.label ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_LABEL);
  if (!label) errors.push("Add a label customers will see.");
  const kind: CouponKind = input.kind === "flat" ? "flat" : "percent";
  const value = money(input.value);
  if (value == null || Number.isNaN(value) || value <= 0) errors.push("Enter the discount.");
  else if (kind === "percent" && value > 100) errors.push("A percentage can't be more than 100.");
  else if (value > MAX_VALUE) errors.push("The discount is too large.");
  const minCart = money(input.minCart);
  if (minCart != null && (Number.isNaN(minCart) || minCart < 0)) errors.push("Minimum cart value must be 0 or more.");
  const maxDiscount = money(input.maxDiscount);
  if (maxDiscount != null && (Number.isNaN(maxDiscount) || maxDiscount <= 0)) errors.push("Maximum discount must be more than 0, or left blank.");
  const categorySlugs = [
    ...new Set((Array.isArray(input.categorySlugs) ? input.categorySlugs : []).map((s) => String(s).trim()).filter(Boolean)),
  ];
  if (!categorySlugs.length) errors.push("Switch the coupon on for at least one category.");
  const startsAt = day(input.startsAt, false);
  const endsAt = day(input.endsAt, true);
  if (startsAt === "bad" || endsAt === "bad") errors.push("Check the dates.");
  else if (startsAt && endsAt && endsAt.getTime() < startsAt.getTime()) errors.push("The end date is before the start date.");
  const usesText = String(input.maxUses ?? "").trim();
  const maxUses = usesText ? Number(usesText) : null;
  if (maxUses != null && (!Number.isInteger(maxUses) || maxUses < 1)) errors.push("Total uses must be a whole number, or left blank.");
  if (errors.length) return { value: null, errors };
  return {
    value: {
      code,
      label,
      kind,
      value: value as number,
      minCart: minCart ?? 0,
      maxDiscount,
      categorySlugs,
      startsAt: startsAt as Date | null,
      endsAt: endsAt as Date | null,
      maxUses,
      oncePerCustomer: input.oncePerCustomer === true,
      active: input.active !== false,
    },
    errors: [],
  };
}

/** Short words for why a coupon doesn't fit, used by the app and the API. */
export function couponReasonText(result: Extract<CouponResult, { ok: false }>) {
  switch (result.reason) {
    case "off":
      return "This coupon is not active.";
    case "notStarted":
      return "This coupon hasn't started yet.";
    case "expired":
      return "This coupon has expired.";
    case "usedUp":
      return "This coupon has been fully used.";
    case "alreadyUsed":
      return "You have already used this coupon.";
    case "belowMinimum":
      return `Add ₹${result.short ?? 0} more to use this coupon.`;
    case "noEligible":
      return "This coupon doesn't apply to the products in your cart.";
  }
}
