import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { after, before, test } from "node:test";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  accountApprovals,
  db,
  pool,
  userProfiles,
  users,
} from "@workspace/db";
import {
  createDevelopmentTestAccount,
  loginUser,
  type DevelopmentTestAccountType,
  verifyDevelopmentTestAccount,
} from "../services/auth-service";
import {
  assertDevelopmentOtpFallback,
  assertDevelopmentTestMode,
  HONEYFLOW_TEST_ACCOUNT_MARKER,
} from "../lib/dev-test-safety";

const testIp = `198.19.${randomInt(1, 250)}.${randomInt(1, 250)}`;
const suffix = randomBytes(5).toString("hex");
const roles: DevelopmentTestAccountType[] = [
  "customer",
  "merchant",
  "pharmacist",
  "delivery_agent",
  "admin",
];
const createdUserIds: string[] = [];
const environmentKeys = [
  "NODE_ENV",
  "HONEYFLOW_DEV_TEST_DATA",
  "HONEYFLOW_EMAIL_WEBHOOK_URL",
  "HONEYFLOW_EMAIL_WEBHOOK_TOKEN",
  "HONEYFLOW_SMS_WEBHOOK_URL",
  "HONEYFLOW_SMS_WEBHOOK_TOKEN",
] as const;
const originalEnvironment = new Map(
  environmentKeys.map((key) => [key, process.env[key]]),
);

before(() => {
  process.env.NODE_ENV = "development";
  process.env.HONEYFLOW_DEV_TEST_DATA = "enabled";
  for (const key of environmentKeys) {
    if (key.includes("WEBHOOK")) delete process.env[key];
  }
});

after(async () => {
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  for (const key of environmentKeys) {
    const original = originalEnvironment.get(key);
    if (original === undefined) delete process.env[key];
    else process.env[key] = original;
  }
  await pool.end();
});

test("development test provisioning is explicitly gated", () => {
  process.env.NODE_ENV = "production";
  assert.throws(() => assertDevelopmentTestMode("Test"));
  process.env.NODE_ENV = "development";
  delete process.env.HONEYFLOW_DEV_TEST_DATA;
  assert.throws(() => assertDevelopmentTestMode("Test"));
  process.env.HONEYFLOW_DEV_TEST_DATA = "enabled";
  process.env.HONEYFLOW_SMS_WEBHOOK_URL = "https://blocked.example.test";
  assert.throws(() => assertDevelopmentOtpFallback());
  delete process.env.HONEYFLOW_SMS_WEBHOOK_URL;
});

test("creates and verifies all five role accounts through the existing auth flow", async () => {
  const created: Array<{
    accountType: DevelopmentTestAccountType;
    email: string;
    password: string;
    userId: string;
  }> = [];

  for (const accountType of roles) {
    const roleSlug = accountType.replaceAll("_", "-");
    const email = `hf-test-${roleSlug}-${suffix}@example.test`;
    const password = `${randomBytes(24).toString("base64url")}Aa1!`;
    const phone = `+9639${randomInt(10_000_000, 100_000_000)}`;
    const result = await createDevelopmentTestAccount(
      { accountType, email, phone, password },
      { ip: testIp, userAgent: "HoneyFlow development account test" },
    );
    createdUserIds.push(result.userId);
    created.push({ accountType, email, password, userId: result.userId });
    assert.match(result.verification.developmentCode ?? "", /^\d{4}$/);

    const verified = await verifyDevelopmentTestAccount(
      email,
      result.verification.developmentCode ?? "",
      { ip: testIp, userAgent: "HoneyFlow development account test" },
    );
    const expectedStatus =
      accountType === "merchant" || accountType === "pharmacist"
        ? "pending_approval"
        : "active";
    assert.equal(verified.accountType, accountType);
    assert.equal(verified.status, expectedStatus);

    const login = await loginUser(
      { identifier: email, password },
      { ip: testIp, userAgent: "HoneyFlow development account test" },
    );
    assert.equal(login.user.accountType, accountType);
    assert.equal(login.user.status, expectedStatus);
    assert.ok(login.session.accessToken.length > 20);

    const [profile] = await db
      .select({ profileInfo: userProfiles.profileInfo })
      .from(userProfiles)
      .where(eq(userProfiles.userId, result.userId))
      .limit(1);
    assert.equal(
      profile?.profileInfo?.[HONEYFLOW_TEST_ACCOUNT_MARKER],
      true,
    );

    if (accountType === "merchant" || accountType === "pharmacist") {
      const [approval] = await db
        .select({ status: accountApprovals.status })
        .from(accountApprovals)
        .where(eq(accountApprovals.userId, result.userId))
        .limit(1);
      assert.equal(approval?.status, "pending");
    }
  }

  assert.equal(created.length, roles.length);
  const remainingFixtureUsers = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(
      and(
        inArray(users.id, created.map((user) => user.userId)),
        sql`${userProfiles.profileInfo}->>${HONEYFLOW_TEST_ACCOUNT_MARKER} = 'true'`,
      ),
    );
  assert.equal(remainingFixtureUsers[0]?.count, roles.length);
});
