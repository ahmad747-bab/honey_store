import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { db, pool, users } from "@workspace/db";
import { eq } from "drizzle-orm";
import app from "../app";

const runId = randomBytes(5).toString("hex");
const testIp = `198.21.${Number.parseInt(runId.slice(0, 2), 16)}.${Number.parseInt(runId.slice(2, 4), 16)}`;
const testPrefix = `hf-search-${runId}`;
const server = app.listen(0);
let baseUrl = "";
let firstUserId = "";
let firstUserToken = "";
let secondUserId = "";
let secondUserToken = "";

async function request(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
  } = {},
) {
  return fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "x-forwarded-for": testIp,
      ...(options.body === undefined
        ? {}
        : { "content-type": "application/json" }),
      ...(options.token
        ? { authorization: `Bearer ${options.token}` }
        : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

async function registerCustomer(suffix: string) {
  const input = {
    fullName: `HoneyFlow Search ${suffix}`,
    email: `${testPrefix}-${suffix}@example.test`,
    phone: `+9665${randomInt(10_000_000, 100_000_000)}`,
    password: "HoneyFlow-Test-Password-123",
    city: "Riyadh",
    accountType: "customer",
    acceptedTerms: true,
  };
  const registeredResponse = await request("/auth/register", {
    method: "POST",
    body: input,
  });
  assert.equal(registeredResponse.status, 201);
  const registered = await readJson<{
    user: { id: string };
    verification: { channel: "email" | "phone"; developmentCode?: string };
  }>(registeredResponse);
  assert.match(registered.verification.developmentCode ?? "", /^\d{4}$/);

  const verifiedResponse = await request("/auth/verification/verify", {
    method: "POST",
    body: {
      contact: input.email,
      channel: registered.verification.channel,
      purpose: "registration",
      code: registered.verification.developmentCode,
    },
  });
  assert.equal(verifiedResponse.status, 200);
  const verified = await readJson<{ session: { accessToken: string } }>(
    verifiedResponse,
  );
  return { id: registered.user.id, token: verified.session.accessToken };
}

before(async () => {
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/api`;
  const first = await registerCustomer("first");
  firstUserId = first.id;
  firstUserToken = first.token;
  const second = await registerCustomer("second");
  secondUserId = second.id;
  secondUserToken = second.token;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  if (firstUserId) await db.delete(users).where(eq(users.id, firstUserId));
  if (secondUserId) await db.delete(users).where(eq(users.id, secondUserId));
  await pool.end();
});

test("recent search history is private, deduplicated, and removable", async () => {
  assert.equal((await request("/search/recent")).status, 401);
  assert.equal(
    (await request("/search/recent", {
      method: "POST",
      body: { query: "Sidr honey" },
    })).status,
    401,
  );

  const invalidShortQuery = await request("/search/recent", {
    method: "POST",
    body: { query: "  " },
    token: firstUserToken,
  });
  assert.equal(invalidShortQuery.status, 400);

  const firstSave = await request("/search/recent", {
    method: "POST",
    body: { query: "  Sidr   Honey  " },
    token: firstUserToken,
  });
  assert.equal(firstSave.status, 200);
  const firstSaved = await readJson<{
    item: { id: string; query: string };
  }>(firstSave);
  assert.equal(firstSaved.item.query, "Sidr Honey");

  const duplicateSave = await request("/search/recent", {
    method: "POST",
    body: { query: "sidr honey" },
    token: firstUserToken,
  });
  assert.equal(duplicateSave.status, 200);
  const duplicate = await readJson<{
    item: { id: string; query: string };
  }>(duplicateSave);
  assert.equal(duplicate.item.id, firstSaved.item.id);
  assert.equal(duplicate.item.query, "sidr honey");

  const secondUserSave = await request("/search/recent", {
    method: "POST",
    body: { query: "Talah Honey" },
    token: secondUserToken,
  });
  assert.equal(secondUserSave.status, 200);

  const secondUserHistory = await readJson<{
    items: Array<{ query: string }>;
  }>(await request("/search/recent", { token: secondUserToken }));
  assert.deepEqual(
    secondUserHistory.items.map((item) => item.query),
    ["Talah Honey"],
  );

  for (let index = 0; index < 11; index += 1) {
    const response = await request("/search/recent", {
      method: "POST",
      body: { query: `Search ${index}` },
      token: firstUserToken,
    });
    assert.equal(response.status, 200);
  }

  const firstUserHistory = await readJson<{
    items: Array<{ id: string; query: string }>;
  }>(await request("/search/recent", { token: firstUserToken }));
  assert.equal(firstUserHistory.items.length, 10);
  assert.equal(firstUserHistory.items[0]?.query, "Search 10");
  assert.ok(!firstUserHistory.items.some((item) => item.query === "Sidr Honey"));

  const retainedItem = firstUserHistory.items[0];
  assert.ok(retainedItem);
  const otherUserDelete = await request(
    `/search/recent/${retainedItem.id}`,
    { method: "DELETE", token: secondUserToken },
  );
  assert.equal(otherUserDelete.status, 204);
  const stillOwned = await readJson<{
    items: Array<{ id: string }>;
  }>(await request("/search/recent", { token: firstUserToken }));
  assert.ok(stillOwned.items.some((item) => item.id === retainedItem.id));

  const remove = await request(`/search/recent/${retainedItem.id}`, {
    method: "DELETE",
    token: firstUserToken,
  });
  assert.equal(remove.status, 204);

  const clearFirst = await request("/search/recent", {
    method: "DELETE",
    token: firstUserToken,
  });
  assert.equal(clearFirst.status, 204);
  const clearedFirst = await readJson<{ items: unknown[] }>(
    await request("/search/recent", { token: firstUserToken }),
  );
  assert.deepEqual(clearedFirst.items, []);

  const secondUnaffected = await readJson<{
    items: Array<{ query: string }>;
  }>(await request("/search/recent", { token: secondUserToken }));
  assert.deepEqual(
    secondUnaffected.items.map((item) => item.query),
    ["Talah Honey"],
  );
});
