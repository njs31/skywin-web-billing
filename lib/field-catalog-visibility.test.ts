import { test } from "node:test";
import assert from "node:assert/strict";
import { hiddenByCatalog } from "./field-catalog-visibility";

test("hiddenByCatalog", () => {
  assert.equal(hiddenByCatalog([]), false);
  assert.equal(hiddenByCatalog([{ subHidden: false, categoryHidden: false }]), false);
  assert.equal(hiddenByCatalog([{ subHidden: true, categoryHidden: false }]), true);
  assert.equal(hiddenByCatalog([{ subHidden: false, categoryHidden: true }]), true);
  // Also in a visible category: stays visible.
  assert.equal(hiddenByCatalog([{ subHidden: true, categoryHidden: false }, { subHidden: false, categoryHidden: false }]), false);
  assert.equal(hiddenByCatalog([{ subHidden: true, categoryHidden: false }, { subHidden: false, categoryHidden: true }]), true);
});
