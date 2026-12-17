import assert from "node:assert/strict";
import test from "node:test";
import { RegisterUserBody } from "@workspace/api-zod";
import {
  isValidContact,
  normalizePhone,
  normalizeRegistrationPhone,
} from "./identity";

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

test("registration accepts the project's Syrian and explicit international formats", () => {
  assert.equal(normalizeRegistrationPhone("09 4412 3456"), "+963944123456");
  assert.equal(normalizeRegistrationPhone("963944123456"), "+963944123456");
  assert.equal(normalizeRegistrationPhone("00963944123456"), "+963944123456");
  assert.equal(normalizeRegistrationPhone("+963944123456"), "+963944123456");
  assert.equal(normalizeRegistrationPhone("+971501234567"), "+971501234567");
  assert.equal(normalizeRegistrationPhone("+963112345678"), null);
  assert.equal(normalizeRegistrationPhone("091234567"), null);
  assert.equal(normalizeRegistrationPhone("09abcdefgh"), null);
  assert.equal(normalizeRegistrationPhone("0512345678"), null);
});

test("registration contract rejects invalid phones, empty passwords, and non-public roles", () => {
  const request = {
    fullName: "Test Customer",
    email: "test@example.com",
    phone: "+963944123456",
    password: "Password123",
    city: "Damascus",
    accountType: "customer",
    acceptedTerms: true,
  };

  assert.equal(RegisterUserBody.safeParse(request).success, true);
  assert.equal(
    RegisterUserBody.safeParse({ ...request, phone: "091234567" }).success,
    false,
  );
  assert.equal(
    RegisterUserBody.safeParse({ ...request, phone: "+963112345678" }).success,
    false,
  );
  assert.equal(
    RegisterUserBody.safeParse({ ...request, password: "        " }).success,
    false,
  );
  assert.equal(
    RegisterUserBody.safeParse({ ...request, password: "short" }).success,
    false,
  );
  assert.equal(
    RegisterUserBody.safeParse({ ...request, password: "x".repeat(129) }).success,
    false,
  );

  for (const accountType of ["customer", "merchant", "pharmacist"] as const) {
    assert.equal(
      RegisterUserBody.safeParse({ ...request, accountType }).success,
      true,
    );
  }
  for (const accountType of ["admin", "delivery_agent"] as const) {
    assert.equal(
      RegisterUserBody.safeParse({ ...request, accountType }).success,
      false,
    );
  }
});
