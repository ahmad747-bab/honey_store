import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import {
  accountApprovals,
  accountNotifications,
  authSessions,
  db,
  professionalDocuments,
  userProfiles,
  users,
} from "@workspace/db";
import app from "../app";
import {
  createOpaqueToken,
  hashPassword,
  hashSecret,
} from "../lib/auth/crypto";
import { deletePrivateDocument } from "../lib/private-storage";

const runId = randomBytes(6).toString("hex");
const server = app.listen(0, "127.0.0.1");
let apiUrl = "";

const createdUserIds: string[] = [];
const storedToClean: Array<{ storageProvider: string; storageKey: string }> = [];

// Minimal valid magic-byte payloads
const VALID_PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n");
const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const VALID_JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const FAKE_PDF_TEXT = Buffer.from("This is plain text pretending to be a PDF");

async function createUser(
  role: "customer" | "merchant" | "pharmacist" | "delivery_agent" | "admin",
  suffix: string,
  withPendingApproval = false,
) {
  const passwordHash = await hashPassword("LicTest-123!");
  const phone = `+9639${randomInt(10_000_000, 99_999_999)}`;
  const [user] = await db
    .insert(users)
    .values({
      fullName: `LicUser ${suffix}`,
      email: `hf-lic-${runId}-${suffix}@example.test`,
      phone,
      passwordHash,
      accountType: role,
      status: withPendingApproval ? "pending_approval" : "active",
      emailVerified: true,
      phoneVerified: true,
    })
    .returning();
  createdUserIds.push(user.id);

  await db.insert(userProfiles).values({
    userId: user.id,
    city: "Damascus",
    address: withPendingApproval ? "Test Street 1" : null,
    businessName: role === "pharmacist" ? `Pharmacy ${suffix}` : undefined,
  });

  if (withPendingApproval) {
    await db.insert(accountApprovals).values({
      userId: user.id,
      status: "pending",
    });
  }

  const token = createOpaqueToken();
  await db.insert(authSessions).values({
    userId: user.id,
    tokenHash: hashSecret(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
  return { user, token };
}

async function uploadDoc(
  token: string | undefined,
  buffer: Buffer,
  filename: string,
  mimeType: string,
): Promise<{ status: number; json: any }> {
  const form = new FormData();
  form.append(
    "document",
    new Blob([new Uint8Array(buffer)], { type: mimeType }),
    filename,
  );
  const res = await fetch(`${apiUrl}/account/pharmacist-license`, {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const json = await res.json();
  return { status: res.status, json };
}

before(async () => {
  await once(server, "listening");
  apiUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(async () => {
  for (const doc of storedToClean) {
    await deletePrivateDocument(doc);
  }
  if (createdUserIds.length) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("pharmacist license upload enforces roles, magic bytes, size limit, private storage, ownership, admin review, and resubmission history", async () => {
  const pharmA = await createUser("pharmacist", "pharmA", true);
  const pharmB = await createUser("pharmacist", "pharmB", true);
  const customer = await createUser("customer", "cust");
  const merchant = await createUser("merchant", "merch", true);
  const delivery = await createUser("delivery_agent", "agent");
  const admin = await createUser("admin", "admin");

  // 1. Unauthenticated blocked
  assert.equal(
    (await uploadDoc(undefined, VALID_PDF, "license.pdf", "application/pdf"))
      .status,
    401,
  );

  // 2. Non-pharmacist roles blocked (customer, merchant, delivery_agent, admin)
  for (const nonPharm of [customer, merchant, delivery, admin]) {
    const getRes = await fetch(`${apiUrl}/account/pharmacist-license`, {
      headers: { authorization: `Bearer ${nonPharm.token}` },
    });
    assert.equal(getRes.status, 403);
    const postRes = await uploadDoc(
      nonPharm.token,
      VALID_PDF,
      "license.pdf",
      "application/pdf",
    );
    assert.equal(postRes.status, 403);
  }

  // 3. Spoofed / unsupported file content rejected (magic byte validation!)
  const spoofedRes = await uploadDoc(
    pharmA.token,
    FAKE_PDF_TEXT,
    "fake.pdf",
    "application/pdf",
  );
  assert.equal(spoofedRes.status, 400);
  assert.equal(spoofedRes.json.code, "UNSUPPORTED_FILE_TYPE");

  // 4. Oversized file rejected (> 5 MB default)
  const oversized = Buffer.alloc(5 * 1024 * 1024 + 64, 0x20);
  VALID_PDF.copy(oversized, 0);
  const overRes = await uploadDoc(
    pharmA.token,
    oversized,
    "huge.pdf",
    "application/pdf",
  );
  assert.equal(overRes.status, 400);
  assert.equal(overRes.json.code, "FILE_TOO_LARGE");

  // 5. Valid PDF uploaded and persisted to private storage + PostgreSQL
  const pdfRes = await uploadDoc(
    pharmA.token,
    VALID_PDF,
    "../secret/my-license.pdf",
    "application/pdf",
  );
  assert.equal(pdfRes.status, 201);
  assert.equal(pdfRes.json.document.mimeType, "application/pdf");
  assert.equal(pdfRes.json.document.reviewStatus, "submitted");
  assert.equal(pdfRes.json.approvalStatus, "pending");
  assert.equal(pdfRes.json.professionalAccess, false);
  const docAId: string = pdfRes.json.document.id;
  const receivedNotifications = await db.select().from(accountNotifications).where(and(
    eq(accountNotifications.userId, pharmA.user.id),
    eq(accountNotifications.type, "license_document_received"),
  ));
  assert.equal(receivedNotifications.length, 1);

  const [dbDocA] = await db
    .select()
    .from(professionalDocuments)
    .where(eq(professionalDocuments.id, docAId));
  assert.ok(dbDocA);
  assert.ok(!dbDocA.storageKey.includes(".."));
  assert.ok(dbDocA.storageKey.startsWith(`pharmacist-licenses/${pharmA.user.id}/`));
  storedToClean.push({
    storageProvider: dbDocA.storageProvider,
    storageKey: dbDocA.storageKey,
  });

  // 6. Duplicate submission blocked while pending review (409)
  const dupRes = await uploadDoc(
    pharmA.token,
    VALID_PNG,
    "second.png",
    "image/png",
  );
  assert.equal(dupRes.status, 409);
  assert.equal(dupRes.json.code, "DOCUMENT_ALREADY_SUBMITTED");

  // 7. Ownership enforcement: owner & admin can download; another pharmacist cannot (403)
  const ownerDownload = await fetch(
    `${apiUrl}/account/pharmacist-license/${docAId}/download`,
    { headers: { authorization: `Bearer ${pharmA.token}` } },
  );
  assert.equal(ownerDownload.status, 200);
  assert.deepEqual(Buffer.from(await ownerDownload.arrayBuffer()), VALID_PDF);

  const otherPharmDownload = await fetch(
    `${apiUrl}/account/pharmacist-license/${docAId}/download`,
    { headers: { authorization: `Bearer ${pharmB.token}` } },
  );
  assert.equal(otherPharmDownload.status, 403);

  const adminDownload = await fetch(
    `${apiUrl}/account/pharmacist-license/${docAId}/download`,
    { headers: { authorization: `Bearer ${admin.token}` } },
  );
  assert.equal(adminDownload.status, 200);

  // 8. Admin-only review enforcement: pharmacist cannot self-approve (403)
  const selfReview = await fetch(
    `${apiUrl}/admin/pharmacist-licenses/${docAId}/review`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${pharmA.token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ decision: "approved" }),
    },
  );
  assert.equal(selfReview.status, 403);

  // 9. Admin rejects with notes -> pharmacist can resubmit JPG & history is preserved!
  const adminReject = await fetch(
    `${apiUrl}/admin/pharmacist-licenses/${docAId}/review`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${admin.token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        decision: "rejected",
        reviewNotes: "License stamp is blurry; please upload a clearer scan.",
      }),
    },
  );
  assert.equal(adminReject.status, 200);
  const rejectBody = (await adminReject.json()) as { reviewStatus: string };
  assert.equal(rejectBody.reviewStatus, "rejected");
  const rejectedNotifications = await db.select().from(accountNotifications).where(and(
    eq(accountNotifications.userId, pharmA.user.id),
    eq(accountNotifications.type, "license_document_rejected"),
  ));
  assert.equal(rejectedNotifications.length, 1);
  assert.ok(!rejectedNotifications[0]?.bodyEn.includes(dbDocA.storageKey));

  const resubRes = await uploadDoc(
    pharmA.token,
    VALID_JPG,
    "clear-license.jpg",
    "image/jpeg",
  );
  assert.equal(resubRes.status, 201);
  assert.equal(resubRes.json.document.mimeType, "image/jpeg");
  assert.equal(resubRes.json.historyCount, 2);
  assert.equal(resubRes.json.professionalAccess, false);

  const [dbDocA2] = await db
    .select()
    .from(professionalDocuments)
    .where(eq(professionalDocuments.id, resubRes.json.document.id));
  storedToClean.push({
    storageProvider: dbDocA2.storageProvider,
    storageKey: dbDocA2.storageKey,
  });

  // 10. Pharmacist B uploads valid PNG
  const pngRes = await uploadDoc(
    pharmB.token,
    VALID_PNG,
    "license-b.png",
    "image/png",
  );
  assert.equal(pngRes.status, 201);
  assert.equal(pngRes.json.document.mimeType, "image/png");
  const [dbDocB] = await db
    .select()
    .from(professionalDocuments)
    .where(eq(professionalDocuments.id, pngRes.json.document.id));
  storedToClean.push({
    storageProvider: dbDocB.storageProvider,
    storageKey: dbDocB.storageKey,
  });
});
