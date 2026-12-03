import { test } from "node:test";
import assert from "node:assert/strict";
import { alertsToSend, cronSecretOk } from "./field-stock-alert-rules";

test("alertsToSend keeps alerts for products with stock left", () => {
  const pending = [
    { id: 1, productId: 10, phone: "9000000001" },
    { id: 2, productId: 11, phone: "9000000002" },
    { id: 3, productId: 12, phone: "9000000003" },
  ];
  // 10 back in stock, 11 still 0 after holds, 12 hidden/unlisted (absent from the map).
  const available = new Map([[10, 4], [11, 0]]);
  assert.deepEqual(alertsToSend(pending, available).map((a) => a.id), [1]);
});

test("cronSecretOk", () => {
  const secret = "a-long-cron-secret-123";
  assert.equal(cronSecretOk(secret, secret), true);
  assert.equal(cronSecretOk("wrong", secret), false);
  assert.equal(cronSecretOk(null, secret), false);
  assert.equal(cronSecretOk("short", "short"), false);
  assert.equal(cronSecretOk("x", undefined), false);
});
