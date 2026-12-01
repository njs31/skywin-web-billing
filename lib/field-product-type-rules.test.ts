import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanProductType, parseProductTypes, typesInUse } from "./field-product-type-rules";

test("types are cleaned to upper case, single spaced, max 40", () => {
  assert.equal(cleanProductType("  insecticides "), "INSECTICIDES");
  assert.equal(cleanProductType("brush   cutter\nspares"), "BRUSH CUTTER SPARES");
  assert.equal(cleanProductType(null), "");
  assert.equal(cleanProductType("x".repeat(50)).length, 40);
});

test("saved map parses and skips bad rows", () => {
  const map = parseProductTypes('{"1494":"Insecticide","x":"A","12":"","13":"herbicides"}');
  assert.deepEqual([...map.entries()].sort((a, b) => a[0] - b[0]), [[13, "HERBICIDES"], [1494, "INSECTICIDE"]]);
  assert.equal(parseProductTypes("oops").size, 0);
  assert.equal(parseProductTypes("[1,2]").size, 0);
});

test("types in use are distinct and sorted, optionally for some products", () => {
  const map = new Map([[1, "HERBICIDES"], [2, "FUNGICIDES"], [3, "HERBICIDES"]]);
  assert.deepEqual(typesInUse(map), ["FUNGICIDES", "HERBICIDES"]);
  assert.deepEqual(typesInUse(map, [1, 3]), ["HERBICIDES"]);
});
