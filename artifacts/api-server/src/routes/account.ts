import { Router, type IRouter } from "express";
import { and, asc, desc, eq, exists, ilike, inArray, isNull, or } from "drizzle-orm";
import { db, users, userProfiles, orders, orderItems, accountNotifications } from "@workspace/db";
import {
  GetAccountResponse, UpdateAccountBody, UpdateAccountResponse,
  GetProfessionalApplicationResponse,
  SubmitProfessionalApplicationBody,
  SubmitProfessionalApplicationResponse,
  ListMyOrdersQueryParams, ListMyOrdersResponse,
  ListAccountNotificationsResponse, ReadAccountNotificationParams,
  findSyrianCity,
} from "@workspace/api-zod";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { validateBody, validatedBody } from "../middlewares/validate-body";
import { getCurrentUser } from "../services/auth-service";
import {
  getProfessionalApplication,
  submitProfessionalApplication,
} from "../services/professional-registration-service";
import { AuthError } from "../lib/auth/errors";
import { verifyPassword } from "../lib/auth/crypto";
import { normalizePhone, isValidContact } from "../lib/auth/identity";
import { enforceRateLimit } from "../lib/auth/rate-limit";
import type { AccountUpdate, ProfessionalApplicationRequest } from "@workspace/api-zod";

const router: IRouter = Router();
router.use("/account", authenticate);
const defaultPreferences = { inAppNotifications: true, emailNotifications: false };

async function readAccount(userId: string) {
  const { user } = await getCurrentUser(userId);
  const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
  const stored = profile?.profileInfo?.notificationPreferences;
  const preferences = stored && typeof stored === "object"
    ? { inAppNotifications: (stored as Record<string, unknown>).inAppNotifications === true,
        emailNotifications: (stored as Record<string, unknown>).emailNotifications === true }
    : defaultPreferences;
  return { user, address: profile?.address ?? null, preferences };
}

router.get("/account", async (_req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  res.json(GetAccountResponse.parse(await readAccount(userId)));
});

router.get("/account/professional-application", async (_req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  res.json(
    GetProfessionalApplicationResponse.parse(
      await getProfessionalApplication(userId),
    ),
  );
});

router.post(
  "/account/professional-application",
  validateBody(SubmitProfessionalApplicationBody.strict()),
  async (_req, res) => {
    const { userId } = res.locals.auth as AuthContext;
    const result = await submitProfessionalApplication(
      userId,
      validatedBody<ProfessionalApplicationRequest>(res),
    );
    res.status(201).json(SubmitProfessionalApplicationResponse.parse(result));
  },
);

router.patch("/account", validateBody(UpdateAccountBody.strict()), async (_req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  const input = validatedBody<AccountUpdate>(res);
  const fullName = input.fullName?.trim();
  if (fullName !== undefined && fullName.length < 2) {
    throw new AuthError(400, "INVALID_NAME", "Enter a full name of at least two characters.", "fullName");
  }
  const phone = input.phone === undefined ? undefined
    : /^09\d{8}$/.test(input.phone.trim())
      ? `+963${input.phone.trim().slice(1)}`
      : normalizePhone(input.phone);
  if (phone !== undefined && !isValidContact(phone, "phone")) {
    throw new AuthError(400, "INVALID_PHONE", "Enter a valid phone number.", "phone");
  }
  if (phone !== undefined) {
    await enforceRateLimit({ action: "account-phone", subject: userId, limit: 5, windowMs: 15 * 60_000 });
  }
  try {
    await db.transaction(async (tx) => {
      const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
      if (!user) throw new AuthError(401, "SESSION_INVALID", "Sign in again.");
      const phoneChanged = phone !== undefined && phone !== user.phone;
      if (phoneChanged) {
        if (!input.currentPassword || !(await verifyPassword(input.currentPassword, user.passwordHash))) {
          throw new AuthError(400, "PASSWORD_REQUIRED", "The correct current password is required to change your phone.", "currentPassword");
        }
      }
      if (fullName !== undefined || phoneChanged) {
        await tx.update(users).set({
          ...(fullName !== undefined ? { fullName } : {}),
          ...(phoneChanged ? { phone, phoneVerified: false } : {}),
        }).where(eq(users.id, userId));
      }
      const [profile] = await tx.select().from(userProfiles).where(eq(userProfiles.userId, userId));
      if (input.city !== undefined || input.address !== undefined || input.preferences !== undefined) {
        const city = input.city ? findSyrianCity(input.city)?.en : profile?.city;
        if (!city) throw new AuthError(400, "INVALID_CITY", "Choose a supported Syrian city.", "city");
        const profileInfo = {
          ...profile?.profileInfo,
          ...(input.preferences ? { notificationPreferences: input.preferences } : {}),
        };
        await tx.insert(userProfiles).values({
          userId, city, address: input.address ?? profile?.address ?? null, profileInfo,
        }).onConflictDoUpdate({
          target: userProfiles.userId,
          set: {
            city,
            ...(input.address !== undefined ? { address: input.address?.trim() || null } : {}),
            profileInfo,
          },
        });
      }
    });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : null;
    const cause = error && typeof error === "object" && "cause" in error ? error.cause : null;
    if (code === "23505" || (cause && typeof cause === "object" && "code" in cause && cause.code === "23505")) {
      throw new AuthError(409, "PHONE_IN_USE", "This phone number is already registered.", "phone");
    }
    throw error;
  }
  res.json(UpdateAccountResponse.parse(await readAccount(userId)));
});

router.get("/orders", authenticate, async (req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  const query = ListMyOrdersQueryParams.safeParse(req.query);
  if (!query.success) throw new AuthError(400, "VALIDATION_ERROR", "Invalid order filters.");
  const page = query.data.page ?? 1;
  const clauses = [eq(orders.userId, userId)];
  if (query.data.status) clauses.push(eq(orders.status, query.data.status));
  const search = query.data.search?.trim();
  if (search) {
    const escaped = search.replace(/[\\%_]/g, "\\$&");
    const pattern = `%${escaped}%`;
    const matchingItem = exists(
      db.select({ id: orderItems.id }).from(orderItems).where(and(
        eq(orderItems.orderId, orders.id),
        or(
          ilike(orderItems.nameAr, pattern),
          ilike(orderItems.nameEn, pattern),
          ilike(orderItems.slug, pattern),
        ),
      )),
    );
    clauses.push(or(ilike(orders.reference, pattern), matchingItem)!);
  }
  const rows = await db.select({
    id: orders.id, reference: orders.reference, totalSyp: orders.totalSyp,
    currencyCode: orders.currencyCode, createdAt: orders.createdAt,
    status: orders.status, paymentStatus: orders.paymentStatus,
  }).from(orders).where(and(...clauses))
    .orderBy(desc(orders.createdAt), desc(orders.id)).limit(21).offset((page - 1) * 20);
  const pageRows = rows.slice(0, 20);
  const itemRows = pageRows.length
    ? await db.select({
        orderId: orderItems.orderId,
        nameAr: orderItems.nameAr,
        nameEn: orderItems.nameEn,
        imageRef: orderItems.imageRef,
        quantity: orderItems.quantity,
        createdAt: orderItems.createdAt,
        id: orderItems.id,
      }).from(orderItems)
        .where(inArray(orderItems.orderId, pageRows.map((order) => order.id)))
        .orderBy(asc(orderItems.createdAt), asc(orderItems.id))
    : [];
  const itemsByOrder = new Map<string, {
    itemCount: number;
    previewItems: { nameAr: string; nameEn: string; imageRef: string | null; quantity: number }[];
  }>();
  for (const item of itemRows) {
    const summary = itemsByOrder.get(item.orderId) ?? { itemCount: 0, previewItems: [] };
    summary.itemCount += item.quantity;
    if (summary.previewItems.length < 2) {
      summary.previewItems.push({
        nameAr: item.nameAr,
        nameEn: item.nameEn,
        imageRef: item.imageRef,
        quantity: item.quantity,
      });
    }
    itemsByOrder.set(item.orderId, summary);
  }
  res.json(ListMyOrdersResponse.parse({
    orders: pageRows.map((order) => ({
      ...order,
      ...(itemsByOrder.get(order.id) ?? { itemCount: 0, previewItems: [] }),
    })),
    page,
    hasMore: rows.length > 20,
  }));
});

router.get("/account/notifications", async (_req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  const notifications = await db.select({
    id: accountNotifications.id, titleAr: accountNotifications.titleAr,
    titleEn: accountNotifications.titleEn, bodyAr: accountNotifications.bodyAr,
    bodyEn: accountNotifications.bodyEn, readAt: accountNotifications.readAt,
    createdAt: accountNotifications.createdAt,
  }).from(accountNotifications).where(eq(accountNotifications.userId, userId))
    .orderBy(desc(accountNotifications.createdAt), desc(accountNotifications.id)).limit(100);
  res.json(ListAccountNotificationsResponse.parse({ notifications }));
});

router.post("/account/notifications/read-all", async (_req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  await db.update(accountNotifications).set({ readAt: new Date() }).where(
    and(eq(accountNotifications.userId, userId), isNull(accountNotifications.readAt)),
  );
  res.sendStatus(204);
});

router.patch("/account/notifications/:notificationId", async (req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  const parsed = ReadAccountNotificationParams.safeParse(req.params);
  if (!parsed.success) throw new AuthError(400, "VALIDATION_ERROR", "Invalid notification.");
  const [notification] = await db.select({ id: accountNotifications.id })
    .from(accountNotifications).where(and(
      eq(accountNotifications.id, parsed.data.notificationId),
      eq(accountNotifications.userId, userId),
    ));
  if (!notification) throw new AuthError(404, "NOTIFICATION_NOT_FOUND", "Notification not found.");
  await db.update(accountNotifications).set({ readAt: new Date() }).where(and(
    eq(accountNotifications.id, notification.id), eq(accountNotifications.userId, userId),
    isNull(accountNotifications.readAt),
  ));
  res.sendStatus(204);
});

export default router;
