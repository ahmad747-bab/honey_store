import assert from "node:assert/strict";
import test from "node:test";
import { isValidContact, normalizePhone } from "./identity";

test("normalizes Syrian local and international phone numbers", () => {
  assert.equal(normalizePhone("0912345678"), "+963912345678");
  assert.equal(normalizePhone("+963912345678"), "+963912345678");
  assert.equal(normalizePhone("00963912345678"), "+963912345678");
  assert.equal(isValidContact("0912345678", "phone"), true);
});

test("preserves Saudi local and other international phone formats", () => {
  assert.equal(normalizePhone("0512345678"), "+966512345678");
  assert.equal(normalizePhone("+971501234567"), "+971501234567");
});
