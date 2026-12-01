import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkDeliverySettings,
  deliveryChoices,
  deliveryOptionFrom,
  missingOfficerOrderFields,
  parseAllowedPins,
  parseDeliverySettings,
  pinAllowed,
  pinsFromText,
} from "./field-delivery-rules";

test("defaults: Standard on, FREE, named as Raja asked; Express renamed", () => {
  const s = parseDeliverySettings(null);
  assert.equal(s.standardEnabled, true);
  assert.equal(s.standardFee, 0);
  assert.equal(s.standardLabel, "Standard Delivery (1 to 2 Days)");
  assert.equal(s.expressLabel, "Express Delivery (Same or Next Day)");
  assert.deepEqual(parseDeliverySettings("not json"), s);
});

test("Standard is listed first and is FREE at 0; Express keeps the live rate", () => {
  const list = deliveryChoices(parseDeliverySettings(null), { amount: 85, transitDays: "1 - 2 Days" });
  assert.deepEqual(list.map((c) => c.id), ["standard", "express"]);
  assert.equal(list[0].free, true);
  assert.equal(list[1].amount, 85);
  const off = deliveryChoices({ ...parseDeliverySettings(null), standardEnabled: false }, { amount: 85 });
  assert.deepEqual(off.map((c) => c.id), ["express"]);
  const flat = deliveryChoices({ ...parseDeliverySettings(null), standardFee: 40 }, { amount: 85 });
  assert.equal(flat[0].amount, 40);
  assert.equal(flat[0].free, false);
});

test("dashboard input is checked", () => {
  assert.deepEqual(checkDeliverySettings({ standardEnabled: true, standardLabel: "A", standardFee: "-1", expressLabel: "B" }).errors.length, 1);
  assert.deepEqual(checkDeliverySettings({ standardEnabled: true, standardLabel: "", standardFee: "0", expressLabel: "B" }).errors.length, 1);
  const ok = checkDeliverySettings({ standardEnabled: false, standardLabel: " Std ", standardFee: "", expressLabel: "Exp" });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.value.standardFee, 0);
  assert.equal(ok.value.standardLabel, "Std");
});

test("delivery option from request", () => {
  assert.equal(deliveryOptionFrom("standard"), "standard");
  assert.equal(deliveryOptionFrom("express"), "express");
  assert.equal(deliveryOptionFrom(undefined), null);
  assert.equal(deliveryOptionFrom("free"), null);
});

test("allowed PINs: off or empty allows all; on allows only the list", () => {
  assert.deepEqual(pinsFromText("612001, 612002\n612001 abc 1234567 600 001"), ["612001", "612002"]);
  assert.equal(pinAllowed({ enabled: false, pins: ["612001"] }, "110001"), true);
  assert.equal(pinAllowed({ enabled: true, pins: [] }, "110001"), true);
  assert.equal(pinAllowed({ enabled: true, pins: ["612001"] }, "612001"), true);
  assert.equal(pinAllowed({ enabled: true, pins: ["612001"] }, "110001"), false);
  assert.equal(pinAllowed({ enabled: true, pins: ["612001"] }, ""), false);
  assert.deepEqual(parseAllowedPins('{"enabled":true,"pins":["612001","bad"]}'), { enabled: true, pins: ["612001"] });
  assert.deepEqual(parseAllowedPins("x"), { enabled: false, pins: [] });
});

test("officer orders need name, mobile, address and PIN", () => {
  assert.deepEqual(missingOfficerOrderFields({ farmerName: "Ravi", farmerPhone: "9876543210", shipPin: "612001", shipAddress: "12 Main St" }), []);
  assert.deepEqual(missingOfficerOrderFields({ farmerName: " ", farmerPhone: "123", shipPin: "61", shipAddress: "" }), [
    "Farmer Name",
    "Mobile Number",
    "Address",
    "PIN code",
  ]);
  // Older apps don't send the address: not checked.
  assert.deepEqual(missingOfficerOrderFields({ farmerName: "Ravi", farmerPhone: "+91 98765 43210", shipPin: "612001" }), []);
});
