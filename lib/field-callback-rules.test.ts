import { test } from "node:test";
import assert from "node:assert/strict";
import { callbackIsOpen, callbackStatusFrom, checkCallbackLog, cleanCallbackMessage } from "./field-callback-rules";

test("open until resolved", () => {
  assert.equal(callbackIsOpen("new"), true);
  assert.equal(callbackIsOpen("later"), true);
  assert.equal(callbackIsOpen("not_reachable"), true);
  assert.equal(callbackIsOpen("resolved"), false);
});

test("statuses and messages", () => {
  assert.equal(callbackStatusFrom("contacted"), "contacted");
  assert.equal(callbackStatusFrom("deleted"), null);
  assert.equal(cleanCallbackMessage("  Need   price\r\n\r\n\r\n\r\nfor weeder "), "Need price\n\nfor weeder");
  assert.equal(cleanCallbackMessage("x".repeat(600)).length, 500);
});

test("logging a call", () => {
  assert.deepEqual(checkCallbackLog({ status: "resolved", note: " Ordered " }), { value: { status: "resolved", note: "Ordered" }, error: null });
  assert.equal(checkCallbackLog({ status: "new" }).value, null);
  assert.equal(checkCallbackLog({ status: "?" }).value, null);
  assert.deepEqual(checkCallbackLog({ status: "later", note: "" }).value, { status: "later", note: null });
});
