import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { and, eq, like } from "drizzle-orm";
import {
  accountNotifications,
  db,
  pool,
  userProfiles,
  users,
  verificationTokens,
} from "@workspace/db";
import { normalizeEmail } from "../lib/auth/identity";
import app from "../app";

const runId = randomBytes(5).toString("hex");
const testPrefix = `hf-test-${runId}`;
const testIp = `198.18.${Number.parseInt(runId.slice(0, 2), 16)}.${Number.parseInt(runId.slice(2, 4), 16)}`;
const server = app.listen(0);
let baseUrl = "";
const deliveryEnvironmentKeys = [
  "HONEYFLOW_EMAIL_FROM_ADDRESS",
  "HONEYFLOW_EMAIL_WEBHOOK_URL",
  "HONEYFLOW_EMAIL_WEBHOOK_TOKEN",
  "HONEYFLOW_SMS_WEBHOOK_URL",
  "HONEYFLOW_SMS_WEBHOOK_TOKEN",
] as const;
const savedDeliveryEnvironment = deliveryEnvironmentKeys.map((key) => process.env[key]);
deliveryEnvironmentKeys.forEach((key) => delete process.env[key]);

type AccountType = "customer" | "merchant" | "pharmacist";
type RegistrationInput = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  city: string;
  accountType: AccountType;
  acceptedTerms: true;
};

function registrationInput(
  suffix: string,
  accountType: AccountType = "customer",
): RegistrationInput {
  return {
    fullName: `HoneyFlow Test ${suffix}`,
    email: `${testPrefix}-${suffix}@example.test`,
    phone: `+9665${randomInt(10_000_000, 100_000_000)}`,
    password: "HoneyFlow-Test-Password-123",
    city: "Riyadh",
    accountType,
    acceptedTerms: true,
  };
}

async function request(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
    ip?: string;
  } = {},
) {
  return fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "x-forwarded-for": options.ip ?? testIp,
      ...(options.body === undefined ? {} : { "content-type": "application/json" }),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

async function register(input: RegistrationInput) {
  const response = await request("/auth/register", {
    method: "POST",
    body: input,
  });
  assert.equal(response.status, 201);
  const payload = await readJson<{
    user: {
      id: string;
      email: string;
      status: string;
      approvalStatus: string | null;
      emailVerified: boolean;
    };
    verification: { channel: string; developmentCode?: string };
  }>(response);
  assert.equal(payload.verification.channel, "email");
  assert.equal(payload.user.email, normalizeEmail(input.email));
  assert.equal(payload.user.emailVerified, false);
  assert.match(payload.verification.developmentCode ?? "", /^\d{4}$/);
  return payload;
}

async function verifyRegistration(input: RegistrationInput, code: string) {
  const response = await request("/auth/verification/verify", {
    method: "POST",
    body: {
      contact: normalizeEmail(input.email),
      channel: "email",
      purpose: "registration",
      code,
    },
  });
  assert.equal(response.status, 200);
  return readJson<{
    user: {
      status: string;
      emailVerified: boolean;
      phoneVerified: boolean;
      professionalAccess: boolean;
    };
    session: { accessToken: string };
  }>(response);
}

before(async () => {
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/api`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await db.delete(users).where(like(users.email, `${testPrefix}%`));
  await pool.end();
  deliveryEnvironmentKeys.forEach((key, index) => {
    const value = savedDeliveryEnvironment[index];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  });
});

test("authentication and verification flows", async (t) => {
  const customer = registrationInput("customer");
  const registrationAttempt = {
    ...customer,
    email: `  ${customer.email.toUpperCase()}  `,
  };
  const registeredCustomer = await register(registrationAttempt);
  const [persistedCustomer] = await db
    .select({
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      passwordHash: users.passwordHash,
      accountType: users.accountType,
      status: users.status,
      emailVerified: users.emailVerified,
      termsAcceptedAt: users.termsAcceptedAt,
    })
    .from(users)
    .where(eq(users.id, registeredCustomer.user.id))
    .limit(1);
  assert.ok(persistedCustomer);
  assert.equal(persistedCustomer.email, normalizeEmail(customer.email));
  assert.equal(persistedCustomer.phone, customer.phone);
  assert.equal(persistedCustomer.accountType, "customer");
  assert.equal(persistedCustomer.status, "pending_verification");
  assert.equal(persistedCustomer.emailVerified, false);
  assert.notEqual(persistedCustomer.passwordHash, customer.password);
  assert.ok(persistedCustomer.termsAcceptedAt);
  const [persistedProfile] = await db
    .select({ city: userProfiles.city })
    .from(userProfiles)
    .where(eq(userProfiles.userId, registeredCustomer.user.id))
    .limit(1);
  assert.equal(persistedProfile?.city, customer.city);

  await t.test("rejects malformed or incomplete registration details", async () => {
    const invalidInputs = [
      { ...registrationInput("invalid-email"), email: "not-an-email" },
      { ...registrationInput("invalid-phone"), phone: "not-a-phone" },
      { ...registrationInput("weak-password"), password: "short" },
      { ...registrationInput("blank-name"), fullName: " " },
      { ...registrationInput("blank-city"), city: "" },
      { ...registrationInput("terms-not-accepted"), acceptedTerms: false },
    ];
    for (const body of invalidInputs) {
      const response = await request("/auth/register", {
        method: "POST",
        body,
      });
      assert.equal(response.status, 400);
    }
  });

  await t.test("blocks login until registration code is verified", async () => {
    const response = await request("/auth/login", {
      method: "POST",
      body: { identifier: customer.email, password: customer.password },
    });
    assert.equal(response.status, 403);
    assert.equal(
      (await readJson<{ code: string }>(response)).code,
      "ACCOUNT_PENDING_VERIFICATION",
    );
  });

  await t.test("rejects duplicate email and phone", async () => {
    const duplicateEmail = await request("/auth/register", {
      method: "POST",
      body: {
        ...registrationInput("duplicate-email"),
        email: customer.email,
      },
    });
    assert.equal(duplicateEmail.status, 409);
    assert.deepEqual(await readJson(duplicateEmail), {
      code: "EMAIL_ALREADY_REGISTERED",
      message: "Email is already registered.",
      field: "email",
    });

    const duplicatePhone = await request("/auth/register", {
      method: "POST",
      body: {
        ...registrationInput("duplicate-phone"),
        phone: customer.phone,
      },
    });
    assert.equal(duplicatePhone.status, 409);
  });

  await t.test("does not allow public admin or delivery registration", async () => {
    for (const accountType of ["admin", "delivery_agent"]) {
      const response = await request("/auth/register", {
        method: "POST",
        body: {
          ...registrationInput(`forbidden-${accountType}`),
          accountType,
        },
      });
      assert.equal(response.status, 400);
    }
  });

  const verifiedCustomer = await verifyRegistration(
    customer,
    registeredCustomer.verification.developmentCode!,
  );
  assert.equal(verifiedCustomer.user.status, "active");
  assert.equal(verifiedCustomer.user.emailVerified, true);
  assert.equal(verifiedCustomer.user.phoneVerified, false);

  await t.test("rejects reuse of a registration verification code", async () => {
    const reusedCode = await request("/auth/verification/verify", {
      method: "POST",
      body: {
        contact: customer.email,
        channel: "email",
        purpose: "registration",
        code: registeredCustomer.verification.developmentCode,
      },
    });
    assert.equal(reusedCode.status, 410);
    assert.equal(
      (await readJson<{ code: string }>(reusedCode)).code,
      "VERIFICATION_CODE_EXPIRED",
    );
  });

  await t.test("rejects expired registration codes and accepts a resent code", async () => {
    const input = registrationInput("expired-registration");
    const registration = await request("/auth/register", {
      method: "POST",
      body: input,
      ip: `198.19.${randomInt(1, 250)}.${randomInt(1, 250)}`,
    });
    assert.equal(registration.status, 201);
    const registered = await readJson<{
      user: { id: string };
      verification: { developmentCode: string };
    }>(registration);
    const [token] = await db
      .select({ id: verificationTokens.id })
      .from(verificationTokens)
      .where(
        and(
          eq(verificationTokens.userId, registered.user.id),
          eq(verificationTokens.purpose, "registration"),
          eq(verificationTokens.tokenKind, "code"),
        ),
      )
      .limit(1);
    assert.ok(token);
    await db
      .update(verificationTokens)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(verificationTokens.id, token.id));

    const expired = await request("/auth/verification/verify", {
      method: "POST",
      body: {
        contact: input.email,
        channel: "email",
        purpose: "registration",
        code: registered.verification.developmentCode,
      },
      ip: `198.21.${randomInt(1, 250)}.${randomInt(1, 250)}`,
    });
    assert.equal(expired.status, 410);
    assert.equal(
      (await readJson<{ code: string }>(expired)).code,
      "VERIFICATION_CODE_EXPIRED",
    );

    const resend = await request("/auth/verification/resend", {
      method: "POST",
      body: {
        contact: input.email,
        channel: "email",
        purpose: "registration",
      },
      ip: `198.22.${randomInt(1, 250)}.${randomInt(1, 250)}`,
    });
    assert.equal(resend.status, 202);
    const resent = await readJson<{
      verification: { developmentCode: string };
    }>(resend);
    assert.match(resent.verification.developmentCode, /^\d{4}$/);
    const [invalidatedToken] = await db
      .select({ usedAt: verificationTokens.usedAt })
      .from(verificationTokens)
      .where(eq(verificationTokens.id, token.id))
      .limit(1);
    assert.ok(invalidatedToken?.usedAt);

    const verifiedResentCode = await request("/auth/verification/verify", {
      method: "POST",
      body: {
        contact: input.email,
        channel: "email",
        purpose: "registration",
        code: resent.verification.developmentCode,
      },
      ip: `198.23.${randomInt(1, 250)}.${randomInt(1, 250)}`,
    });
    assert.equal(verifiedResentCode.status, 200);
    assert.equal(
      (await readJson<{ user: { status: string } }>(verifiedResentCode)).user
        .status,
      "active",
    );
  });

  await t.test("supports login, protected profile, and logout", async () => {
    const login = await request("/auth/login", {
      method: "POST",
      body: { identifier: customer.phone, password: customer.password },
    });
    assert.equal(login.status, 200);
    const session = await readJson<{
      user: { email: string };
      session: { accessToken: string };
    }>(login);
    assert.equal(session.user.email, customer.email);

    const currentUser = await request("/auth/me", {
      token: session.session.accessToken,
    });
    assert.equal(currentUser.status, 200);
    const currentUserPayload = await readJson<{ user: { id: string } }>(currentUser);
    assert.equal(currentUserPayload.user.id, registeredCustomer.user.id);

    const logout = await request("/auth/logout", {
      method: "POST",
      token: session.session.accessToken,
    });
    assert.equal(logout.status, 204);

    const revoked = await request("/auth/me", {
      token: session.session.accessToken,
    });
    assert.equal(revoked.status, 401);

    const reauthenticated = await request("/auth/login", {
      method: "POST",
      body: { identifier: customer.email, password: customer.password },
    });
    assert.equal(reauthenticated.status, 200);
  });

  await t.test("rejects invalid credentials and protected access", async () => {
    const invalidLogin = await request("/auth/login", {
      method: "POST",
      body: { identifier: customer.email, password: "wrong-password" },
    });
    assert.equal(invalidLogin.status, 401);

    const protectedResponse = await request("/auth/me");
    assert.equal(protectedResponse.status, 401);
  });

  for (const accountType of ["merchant", "pharmacist"] as const) {
    await t.test(`${accountType} remains locked pending approval`, async () => {
      const input = registrationInput(accountType, accountType);
      const registered = await register(input);
      assert.equal(registered.user.status, "pending_verification");
      assert.equal(registered.user.approvalStatus, "pending");

      const verified = await verifyRegistration(
        input,
        registered.verification.developmentCode!,
      );
      assert.equal(verified.user.status, "pending_approval");
      assert.equal(verified.user.professionalAccess, false);
    });
  }

  await t.test("rejects incorrect and expired verification codes", async () => {
    const recovery = await request("/auth/password-reset/request", {
      method: "POST",
      body: { contact: customer.email, channel: "email" },
    });
    assert.equal(recovery.status, 202);
    const recoveryPayload = await readJson<{
      verification: { developmentCode: string };
    }>(recovery);
    const code = recoveryPayload.verification.developmentCode;
    assert.match(code, /^\d{4}$/);

    const incorrectCode = code === "0000" ? "0001" : "0000";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const incorrect = await request("/auth/verification/verify", {
        method: "POST",
        body: {
          contact: customer.email,
          channel: "email",
          purpose: "password_reset",
          code: incorrectCode,
        },
      });
      assert.equal(incorrect.status, 400);
    }
    const exhausted = await request("/auth/verification/verify", {
      method: "POST",
      body: {
        contact: customer.email,
        channel: "email",
        purpose: "password_reset",
        code: incorrectCode,
      },
    });
    assert.equal(exhausted.status, 410);

    const expiredRequest = await request("/auth/password-reset/request", {
      method: "POST",
      body: { contact: customer.email, channel: "email" },
    });
    assert.equal(expiredRequest.status, 202);
    const expiredPayload = await readJson<{
      verification: { developmentCode: string };
    }>(expiredRequest);
    await db
      .update(verificationTokens)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(
        and(
          eq(verificationTokens.userId, registeredCustomer.user.id),
          eq(verificationTokens.purpose, "password_reset"),
          eq(verificationTokens.tokenKind, "code"),
        ),
      );
    const expired = await request("/auth/verification/verify", {
      method: "POST",
      body: {
        contact: customer.email,
        channel: "email",
        purpose: "password_reset",
        code: expiredPayload.verification.developmentCode,
      },
    });
    assert.equal(expired.status, 410);
  });

  await t.test("requires a provider in production", async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const providerKeys = [
      "HONEYFLOW_EMAIL_FROM_ADDRESS",
      "HONEYFLOW_EMAIL_WEBHOOK_URL",
      "HONEYFLOW_EMAIL_WEBHOOK_TOKEN",
      "HONEYFLOW_SMS_WEBHOOK_URL",
      "HONEYFLOW_SMS_WEBHOOK_TOKEN",
    ] as const;
    const savedProviders = providerKeys.map((key) => process.env[key]);
    providerKeys.forEach((key) => delete process.env[key]);
    process.env.NODE_ENV = "production";
    try {
      const providerRequestIp = `198.20.${randomInt(1, 250)}.${randomInt(1, 250)}`;
      const providerRegistrationIp = `198.20.${randomInt(1, 250)}.${randomInt(1, 250)}`;
      const response = await request("/auth/password-reset/request", {
        method: "POST",
        body: {
          contact: `+9665${randomInt(10_000_000, 100_000_000)}`,
          channel: "phone",
        },
        ip: providerRequestIp,
      });
      assert.equal(response.status, 503);
      assert.equal(
        (await readJson<{ code: string }>(response)).code,
        "VERIFICATION_DELIVERY_NOT_CONFIGURED",
      );
      const unconfiguredRegistration = await request("/auth/register", {
        method: "POST",
        body: registrationInput("email-sender-unconfigured"),
        ip: providerRegistrationIp,
      });
      assert.equal(unconfiguredRegistration.status, 503);
      assert.equal(
        (await readJson<{ code: string }>(unconfiguredRegistration)).code,
        "EMAIL_SENDER_NOT_CONFIGURED",
      );
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
      providerKeys.forEach((key, index) => {
        const value = savedProviders[index];
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });

  await t.test("resets password once and invalidates existing sessions", async () => {
    const activeLogin = await request("/auth/login", {
      method: "POST",
      body: { identifier: customer.email, password: customer.password },
    });
    const oldSession = await readJson<{ session: { accessToken: string } }>(
      activeLogin,
    );

    const recovery = await request("/auth/password-reset/request", {
      method: "POST",
      body: { contact: customer.email, channel: "email" },
    });
    assert.equal(recovery.status, 202);
    const recoveryPayload = await readJson<{
      verification: { developmentCode: string };
    }>(recovery);
    const verified = await request("/auth/verification/verify", {
      method: "POST",
      body: {
        contact: customer.email,
        channel: "email",
        purpose: "password_reset",
        code: recoveryPayload.verification.developmentCode,
      },
    });
    assert.equal(verified.status, 200);
    const verification = await readJson<{ resetToken: string }>(verified);

    const reset = await request("/auth/password-reset/complete", {
      method: "POST",
      body: {
        resetToken: verification.resetToken,
        password: "HoneyFlow-New-Password-456",
      },
    });
    assert.equal(reset.status, 200);

    const invalidated = await request("/auth/me", {
      token: oldSession.session.accessToken,
    });
    assert.equal(invalidated.status, 401);

    const oldPasswordLogin = await request("/auth/login", {
      method: "POST",
      body: { identifier: customer.email, password: customer.password },
    });
    assert.equal(oldPasswordLogin.status, 401);

    const newPasswordLogin = await request("/auth/login", {
      method: "POST",
      body: {
        identifier: customer.email,
        password: "HoneyFlow-New-Password-456",
      },
    });
    assert.equal(newPasswordLogin.status, 200);
  });

  await t.test("changes password with the current password and revokes other sessions", async () => {
    const currentPassword = "HoneyFlow-New-Password-456";
    const currentLogin = await request("/auth/login", {
      method: "POST",
      body: { identifier: customer.email, password: currentPassword },
    });
    assert.equal(currentLogin.status, 200);
    const currentSession = await readJson<{ session: { accessToken: string } }>(currentLogin);
    const mutedPreferences = await request("/account", {
      method: "PATCH",
      token: currentSession.session.accessToken,
      body: {
        preferences: {
          inAppNotifications: false,
          emailNotifications: false,
          notificationCategories: { orders: false, delivery: false, account: false },
        },
      },
    });
    assert.equal(mutedPreferences.status, 200);
    const otherLogin = await request("/auth/login", {
      method: "POST",
      body: { identifier: customer.email, password: currentPassword },
    });
    assert.equal(otherLogin.status, 200);
    const otherSession = await readJson<{ session: { accessToken: string } }>(otherLogin);

    const invalidCurrent = await request("/auth/password/change", {
      method: "POST",
      token: currentSession.session.accessToken,
      body: { currentPassword: "incorrect-password", newPassword: "HoneyFlow-Changed-Password-789" },
    });
    assert.equal(invalidCurrent.status, 400);

    const samePassword = await request("/auth/password/change", {
      method: "POST",
      token: currentSession.session.accessToken,
      body: { currentPassword, newPassword: currentPassword },
    });
    assert.equal(samePassword.status, 400);

    const changed = await request("/auth/password/change", {
      method: "POST",
      token: currentSession.session.accessToken,
      body: { currentPassword, newPassword: "HoneyFlow-Changed-Password-789" },
    });
    assert.equal(changed.status, 200);
    assert.equal((await request("/auth/me", { token: currentSession.session.accessToken })).status, 200);
    assert.equal((await request("/auth/me", { token: otherSession.session.accessToken })).status, 401);
    const securityNotifications = await db.select().from(accountNotifications).where(
      and(
        eq(accountNotifications.userId, registeredCustomer.user.id),
        eq(accountNotifications.type, "password_changed"),
      ),
    );
    assert.equal(securityNotifications.length, 1);
    assert.equal((await request("/auth/login", {
      method: "POST",
      body: { identifier: customer.phone, password: currentPassword },
    })).status, 401);
    assert.equal((await request("/auth/login", {
      method: "POST",
      body: { identifier: customer.phone, password: "HoneyFlow-Changed-Password-789" },
    })).status, 200);
  });
});
