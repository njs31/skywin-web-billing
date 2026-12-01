import { test } from "node:test";
import assert from "node:assert/strict";
import { checkVariantGroup, packValueFromName, sizeRank, sortVariantMembers } from "./field-variant-rules";

test("pack size from product names", () => {
  assert.equal(packValueFromName("HY. ASHGOURD - MAHYCO 1 - 50 GM"), "50 g");
  assert.equal(packValueFromName("S M 6 HY RADISH VKS 1201 100GRM"), "100 g");
  assert.equal(packValueFromName("A SS -3 HY SORGHUM SUDHAN GRASS (1KG)"), "1 kg");
  assert.equal(packValueFromName("LIZARD SPRAY 250ML"), "250 ml");
  assert.equal(packValueFromName("TARPAULIN BLUE"), "");
});

test("sizes sort by real amount, not text", () => {
  assert.equal(sizeRank("1 kg"), 1000);
  assert.equal(sizeRank("500 GM"), 500);
  assert.equal(sizeRank("2 L"), 2000);
  const sorted = sortVariantMembers([
    { productId: 1, value1: "1 kg" },
    { productId: 2, value1: "50 g" },
    { productId: 3, value1: "5 g" },
    { productId: 4, value1: "500 g" },
  ]);
  assert.deepEqual(sorted.map((m) => m.productId), [3, 2, 4, 1]);
});

test("second choice breaks ties; values without amounts go last", () => {
  const sorted = sortVariantMembers([
    { productId: 1, value1: "120 GSM", value2: "30X24" },
    { productId: 2, value1: "120 GSM", value2: "9X6" },
    { productId: 3, value1: "Large" },
  ]);
  assert.deepEqual(sorted.map((m) => m.productId), [2, 1, 3]);
});

test("dashboard form", () => {
  const ok = checkVariantGroup({
    title: "Bitter gourd",
    option1Name: "",
    members: [
      { productId: 5, value1: "50 g" },
      { productId: 6, value1: "5 g" },
      { productId: 6, value1: "dup" },
    ],
  });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.value?.option1Name, "Pack size");
  assert.equal(ok.value?.members.length, 2);
  const bad = checkVariantGroup({ title: "", members: [{ productId: 1, value1: "5 g" }, { productId: 2, value1: "5 G" }] });
  assert.deepEqual(bad.errors, ["Add the name shown in the app.", "Two products have the same size. Each product needs its own."]);
  const two = checkVariantGroup({ title: "x", option2Name: "Dimension", members: [{ productId: 1, value1: "a" }, { productId: 2, value1: "b", value2: "c" }] });
  assert.deepEqual(two.errors, ["Fill in “Dimension” for every product."]);
});
