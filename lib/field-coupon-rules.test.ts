import { test } from "node:test";
import assert from "node:assert/strict";
import { checkCoupon, cleanCouponCode, couponDiscount, lineTotal, splitCouponDiscount, type Coupon, type CouponLine } from "./field-coupon-rules";

const base: Coupon = {
  id: 1,
  code: "SEED10",
  label: "10% off seeds",
  kind: "percent",
  value: 10,
  minCart: 0,
  maxDiscount: null,
  categorySlugs: ["seeds"],
  startsAt: null,
  endsAt: null,
  maxUses: null,
  oncePerCustomer: false,
  active: true,
};
const now = new Date("2026-12-10T10:00:00+05:30");
// 100 + 5% GST = 105 each; 200 at 18% = 236.
const seeds: CouponLine = { productId: 1, qty: 2, rate: 100, gstRate: 5 };
const tool: CouponLine = { productId: 2, qty: 1, rate: 200, gstRate: 18 };
const eligible = new Set([1]);

test("percentage off only the eligible products", () => {
  const r = couponDiscount(base, [seeds, tool], eligible, now);
  assert.deepEqual(r, { ok: true, discount: 21, eligibleTotal: 210, cartTotal: 446 });
});

test("percentage is capped by the maximum discount", () => {
  const r = couponDiscount({ ...base, value: 50, maxDiscount: 60 }, [seeds], eligible, now);
  assert.equal(r.ok && r.discount, 60);
});

test("flat amount never exceeds what the eligible products cost", () => {
  const r = couponDiscount({ ...base, kind: "flat", value: 500 }, [seeds, tool], eligible, now);
  assert.equal(r.ok && r.discount, 210);
});

test("minimum cart value counts the whole cart and says how much more", () => {
  const r = couponDiscount({ ...base, minCart: 500 }, [seeds, tool], eligible, now);
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.reason, "belowMinimum");
  assert.equal(!r.ok && r.short, 54);
});

test("dates, switch, usage limits and eligibility", () => {
  const lines = [seeds];
  assert.equal(couponDiscount({ ...base, active: false }, lines, eligible, now).ok, false);
  const later = couponDiscount({ ...base, startsAt: new Date("2026-12-11") }, lines, eligible, now);
  assert.equal(!later.ok && later.reason, "notStarted");
  const past = couponDiscount({ ...base, endsAt: new Date("2026-12-09") }, lines, eligible, now);
  assert.equal(!past.ok && past.reason, "expired");
  const used = couponDiscount({ ...base, maxUses: 5 }, lines, eligible, now, { total: 5, byCustomer: 0 });
  assert.equal(!used.ok && used.reason, "usedUp");
  const mine = couponDiscount({ ...base, oncePerCustomer: true }, lines, eligible, now, { total: 1, byCustomer: 1 });
  assert.equal(!mine.ok && mine.reason, "alreadyUsed");
  const none = couponDiscount(base, [tool], eligible, now);
  assert.equal(!none.ok && none.reason, "noEligible");
});

test("split puts the discount on eligible lines, before GST, adding back up", () => {
  const a: CouponLine = { productId: 1, qty: 3, rate: 33.33, gstRate: 5 };
  const b: CouponLine = { productId: 3, qty: 1, rate: 50, gstRate: 18 };
  const lines = [a, tool, b];
  const ids = new Set([1, 3]);
  const r = couponDiscount({ ...base, value: 15 }, lines, ids, now);
  assert.ok(r.ok);
  const off = splitCouponDiscount(r.discount, lines, ids);
  assert.equal(off[1], 0);
  // Put GST back on each line's before-GST discount: it adds up to the coupon (within paise).
  const back = off[0] * 1.05 + off[2] * 1.18;
  assert.ok(Math.abs(back - r.discount) < 0.05, `got ${back}`);
});

test("line total is the GST-inclusive price the app shows", () => {
  assert.equal(lineTotal({ productId: 1, qty: 3, rate: 33.33, gstRate: 5 }), 105);
});

test("dashboard form", () => {
  assert.equal(cleanCouponCode(" seed 10! "), "SEED10");
  const ok = checkCoupon({ code: "diwali", label: "Diwali", kind: "flat", value: "50", categorySlugs: ["seeds"], endsAt: "2026-12-31" });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.value?.code, "DIWALI");
  assert.equal(ok.value?.endsAt?.toISOString(), "2026-12-31T18:29:59.000Z");
  const bad = checkCoupon({ code: "x", kind: "percent", value: "120", categorySlugs: [], maxUses: "1.5" });
  assert.equal(bad.value, null);
  assert.equal(bad.errors.length, 5);
});
