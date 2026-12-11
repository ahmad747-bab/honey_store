import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { authSessions, db, users } from "@workspace/db";
import app from "../app";
import { createOpaqueToken, hashPassword, hashSecret } from "../lib/auth/crypto";

test("delivery history handles an empty agent history, role checks, and filter validation without creating orders", async () => {
  const createdUserIds: string[] = [];
  const server = createServer(app);
  const testSuffix = randomBytes(8).toString("hex");

  const createTestUser = async (role: "delivery_agent" | "customer" | "admin") => {
    const [user] = await db
      .insert(users)
      .values({
        fullName: `History test ${role}`,
        email: `hf-history-${testSuffix}-${role}@example.test`,
        phone: `+9639${randomInt(10_000_000, 99_999_999)}`,
        passwordHash: await hashPassword("History-Test-Only-123!"),
        accountType: role,
        status: "active",
        emailVerified: true,
        phoneVerified: true,
      })
      .returning();
    createdUserIds.push(user.id);

    const token = createOpaqueToken();
    await db.insert(authSessions).values({
      userId: user.id,
      tokenHash: hashSecret(token),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    return token;
  };

  try {
    const agentToken = await createTestUser("delivery_agent");
    const customerToken = await createTestUser("customer");
    const adminToken = await createTestUser("admin");

    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address() as AddressInfo;
    const apiUrl = `http://127.0.0.1:${port}/api/delivery/history`;
    const request = async (query = "", token?: string) => {
      const response = await fetch(`${apiUrl}${query}`, {
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });
      return { status: response.status, body: await response.json() as Record<string, any> };
    };

    const emptyHistory = await request("?limit=10", agentToken);
    assert.equal(emptyHistory.status, 200);
    assert.deepEqual(emptyHistory.body.items, []);
    assert.equal(emptyHistory.body.totalCount, 0);
    assert.equal(emptyHistory.body.nextCursor, null);
    assert.deepEqual(emptyHistory.body.statistics, {
      total: 0,
      delivered: 0,
      failedDelivery: 0,
      cancelled: 0,
    });

    const filteredEmptyHistory = await request(
      "?search=HF-2026-1041&status=failed_delivery&limit=10&from=2026-12-01T00%3A00%3A00Z&to=2026-12-12T00%3A00%3A00Z",
      agentToken,
    );
    assert.equal(filteredEmptyHistory.status, 200);
    assert.deepEqual(filteredEmptyHistory.body.items, []);
    assert.equal(filteredEmptyHistory.body.statistics.failedDelivery, 0);

    const invalidRange = await request(
      "?from=2026-12-12T00%3A00%3A00Z&to=2026-12-01T00%3A00%3A00Z",
      agentToken,
    );
    assert.equal(invalidRange.status, 400);

    const invalidCalendarDate = await request(
      "?from=2026-02-31T00%3A00%3A00Z&to=2026-03-01T00%3A00%3A00Z",
      agentToken,
    );
    assert.equal(invalidCalendarDate.status, 400);

    const invalidCursor = await request("?cursor=not-a-cursor", agentToken);
    assert.equal(invalidCursor.status, 400);
    assert.equal((await request()).status, 401);
    assert.equal((await request("", customerToken)).status, 403);
    assert.equal((await request("", adminToken)).status, 403);
  } finally {
    if (server.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (createdUserIds.length > 0) {
      await db.delete(authSessions).where(inArray(authSessions.userId, createdUserIds));
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }
  }
});
