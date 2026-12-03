import { test } from "node:test";
import assert from "node:assert/strict";
import { applyFieldPrice, checkFieldPriceInput, cleanFieldPrice } from "./field-price-rules";
import { billedRate, legitimateRates, minimumLineTotal } from "./field-order-pricing";

const row = { saleRate: "100.00", wholesaleRate: null, batchSaleRate: "120.00", discountPercent: "0", gstRate: "18" };

test("cleanFieldPrice keeps positive prices only", () => {
  assert.equal(cleanFieldPrice("85.456"), 85.46);
  assert.equal(cleanFieldPrice(null), null);
  assert.equal(cleanFieldPrice("0"), null);
  assert.equal(cleanFieldPrice(""), null);
  assert.equal(cleanFieldPrice("abc"), null);
});

test("applyFieldPrice replaces the sale rate and drops the batch rate", () => {
  const priced = applyFieldPrice(row, 90);
  assert.equal(priced.saleRate, "90.00");
  assert.equal(priced.batchSaleRate, null);
  assert.equal(priced.gstRate, "18");
  assert.equal(applyFieldPrice(row, null), row);
  assert.equal(applyFieldPrice(row, 0), row);
});

test("order pricing follows the app price when it is below billing", () => {
  const priced = applyFieldPrice(row, 90);
  assert.equal(legitimateRates(priced).billing, 90);
  assert.equal(billedRate(priced, 90), 90);
  // A phone sending less than the app price is billed at the app price.
  assert.equal(billedRate(priced, 50), 90);
  assert.equal(minimumLineTotal(priced, 2), 212.4);
});

test("order pricing follows the app price when it is above billing", () => {
  const priced = applyFieldPrice(row, 150);
  assert.equal(billedRate(priced, 120), 150);
  assert.equal(billedRate(priced, 150), 150);
});

test("an offer discount applies to the app price", () => {
  const priced = applyFieldPrice({ ...row, discountPercent: "10" }, 90);
  assert.equal(legitimateRates(priced).floor, 81);
  assert.equal(billedRate(priced, 81), 81);
});

test("checkFieldPriceInput", () => {
  assert.deepEqual(checkFieldPriceInput("₹1,250.5"), { ok: true, price: 1250.5 });
  assert.equal(checkFieldPriceInput("").ok, false);
  assert.equal(checkFieldPriceInput("-3").ok, false);
  assert.equal(checkFieldPriceInput("x").ok, false);
});
