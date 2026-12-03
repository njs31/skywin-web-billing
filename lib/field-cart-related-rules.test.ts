import { test } from "node:test";
import assert from "node:assert/strict";
import { CART_RELATED_MAX, parseRelatedIds } from "./field-cart-related-rules";

test("parseRelatedIds", () => {
  assert.deepEqual(parseRelatedIds("[3, 1, 3, \"7\", -1, 0, 2.5, \"x\"]"), [3, 1, 7]);
  assert.deepEqual(parseRelatedIds(null), []);
  assert.deepEqual(parseRelatedIds("{\"a\":1}"), []);
  assert.deepEqual(parseRelatedIds("not json"), []);
  assert.equal(parseRelatedIds(JSON.stringify(Array.from({ length: 50 }, (_, i) => i + 1))).length, CART_RELATED_MAX);
});
