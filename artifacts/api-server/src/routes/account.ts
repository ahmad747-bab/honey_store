import { Router, type IRouter } from "express";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, exists, ilike, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db, users, userProfiles, orders, orderItems, accountNotifications } from "@workspace/db";
import {
  GetAccountResponse, UpdateAccountBody, UpdateAccountResponse,
  GetProfessionalApplicationResponse,
  SubmitProfessionalApplicationBody,
  SubmitProfessionalApplicationResponse,
  ListMyOrdersQueryParams, ListMyOrdersResponse,
  ListAccountNotificationsQueryParams, ListAccountNotificationsResponse,
  ReadAccountNotificationParams, DeleteAccountNotificationParams,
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
import { broadcastNotificationsChanged } from "../lib/notification-realtime";
import { createAccountNotification } from "../services/account-notification-service";
import type { AccountUpdate, ProfessionalApplicationRequest } from "@workspace/api-zod";

const router: IRouter = Router();
router.use("/account", authenticate);
const defaultPreferences = {
  inAppNotifications: true,
  emailNotifications: false,
  notificationCategories: { orders: true, delivery: true, account: true },
};
const defaultAppPreferences = {
  locale: "ar" as const,
  theme: "system" as const,
  automaticDirection: true,
  layoutDirection: "rtl" as const,
};

function parseNotificationCursor(value: string | undefined) {
  if (!value) return null;
  try {
    const decoded = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as {
      createdAt?: unknown;
      id?: unknown;
    };
    const createdAt =
      typeof decoded.createdAt === "string" ? new Date(decoded.createdAt) : null;
    const id =
      typeof decoded.id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(decoded.id)
        ? decoded.id
        : null;
    if (!createdAt || Number.isNaN(createdAt.getTime()) || !id) throw new Error();
    return { createdAt, id };
  } catch {
    throw new AuthError(400, "VALIDATION_ERROR", "Invalid notification cursor.", "cursor");
  }
}

async function readAccount(userId: string) {
  const { user } = await getCurrentUser(userId);
  const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
  const storedNotificationPreferences = profile?.profileInfo?.notificationPreferences;
  const stored = storedNotificationPreferences && typeof storedNotificationPreferences === "object"
    ? storedNotificationPreferences as Record<string, unknown>
    : {};
  const storedCategories = stored.notificationCategories && typeof stored.notificationCategories === "object"
    ? stored.notificationCategories as Record<string, unknown>
    : {};
  const preferences = {
    inAppNotifications: typeof stored.inAppNotifications === "boolean"
      ? stored.inAppNotifications
      : defaultPreferences.inAppNotifications,
    emailNotifications: typeof stored.emailNotifications === "boolean"
      ? stored.emailNotifications
      : defaultPreferences.emailNotifications,
    notificationCategories: {
      orders: typeof storedCategories.orders === "boolean" ? storedCategories.orders : true,
      delivery: typeof storedCategories.delivery === "boolean" ? storedCategories.delivery : true,
      account: typeof storedCategories.account === "boolean" ? storedCategories.account : true,
    },
  };
  const storedAppPreferences = profile?.profileInfo?.appPreferences;
  const app = storedAppPreferences && typeof storedAppPreferences === "object"
    ? storedAppPreferences as Record<string, unknown>
    : {};
  const locale = app.locale === "en" ? "en" : "ar";
  const automaticDirection = typeof app.automaticDirection === "boolean" ? app.automaticDirection : true;
  const appPreferences = {
    locale,
    theme: app.theme === "light" || app.theme === "dark" ? app.theme : "system",
    automaticDirection,
    layoutDirection: automaticDirection
      ? locale === "ar" ? "rtl" : "ltr"
      : app.layoutDirection === "ltr" ? "ltr" : "rtl",
  };
  return { user, address: profile?.address ?? null, preferences, appPreferences };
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
  let detailsChanged = false;
  try {
    await db.transaction(async (tx) => {
      const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
      if (!user) throw new AuthError(401, "SESSION_INVALID", "Sign in again.");
      const [profile] = await tx.select().from(userProfiles).where(eq(userProfiles.userId, userId));
      const phoneChanged = phone !== undefined && phone !== user.phone;
      const nextCity = input.city
        ? findSyrianCity(input.city)?.en
        : profile?.city;
      const nextAddress =
        input.address !== undefined
          ? input.address?.trim() || null
          : profile?.address ?? null;
      detailsChanged =
        (fullName !== undefined && fullName !== user.fullName) ||
        phoneChanged ||
        (input.city !== undefined && nextCity !== profile?.city) ||
        (input.address !== undefined && nextAddress !== (profile?.address ?? null));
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
      if (
        input.city !== undefined ||
        input.address !== undefined ||
        input.preferences !== undefined ||
        input.appPreferences !== undefined
      ) {
        const city = input.city ? findSyrianCity(input.city)?.en : profile?.city;
        if (!city) throw new AuthError(400, "INVALID_CITY", "Choose a supported Syrian city.", "city");
        const profileInfo = {
          ...profile?.profileInfo,
          ...(input.preferences ? { notificationPreferences: input.preferences } : {}),
          ...(input.appPreferences ? { appPreferences: input.appPreferences } : {}),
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
      if (detailsChanged) {
        await createAccountNotification(tx, {
          userId,
          category: "account",
          type: "account_details_updated",
          titleAr: "تم تحديث بيانات حسابك",
          titleEn: "Your account details were updated",
          bodyAr: "تم حفظ التغييرات على بيانات حسابك بنجاح.",
          bodyEn: "Your account details were saved successfully.",
          relatedEntityType: "account",
          relatedEntityId: userId,
          eventKey: `account:${userId}:updated:${randomUUID()}`,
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
  if (detailsChanged) broadcastNotificationsChanged([userId]);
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

router.get("/account/notifications", async (req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  const parsed = ListAccountNotificationsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    throw new AuthError(400, "VALIDATION_ERROR", "Invalid notification query.");
  }
  const { category = "all", cursor: cursorParam, limit = 20 } = parsed.data;
  const cursor = parseNotificationCursor(cursorParam);
  const conditions = [eq(accountNotifications.userId, userId)];
  if (category !== "all") {
    conditions.push(eq(accountNotifications.category, category));
  }
  if (cursor) {
    conditions.push(
      or(
        lt(accountNotifications.createdAt, cursor.createdAt),
        and(
          eq(accountNotifications.createdAt, cursor.createdAt),
          lt(accountNotifications.id, cursor.id),
        ),
      )!,
    );
  }
  const countConditions = [eq(accountNotifications.userId, userId)];
  if (category !== "all") {
    countConditions.push(eq(accountNotifications.category, category));
  }
  const [unreadRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(accountNotifications)
    .where(and(eq(accountNotifications.userId, userId), isNull(accountNotifications.readAt)));
  const [totalRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(accountNotifications)
    .where(and(...countConditions));
  const notifications = await db.select({
    id: accountNotifications.id,
    category: accountNotifications.category,
    type: accountNotifications.type,
    relatedEntityType: accountNotifications.relatedEntityType,
    relatedEntityId: accountNotifications.relatedEntityId,
    titleAr: accountNotifications.titleAr,
    titleEn: accountNotifications.titleEn, bodyAr: accountNotifications.bodyAr,
    bodyEn: accountNotifications.bodyEn, readAt: accountNotifications.readAt,
    createdAt: accountNotifications.createdAt,
  }).from(accountNotifications).where(and(...conditions))
    .orderBy(desc(accountNotifications.createdAt), desc(accountNotifications.id)).limit(limit + 1);
  const hasMore = notifications.length > limit;
  const page = hasMore ? notifications.slice(0, limit) : notifications;
  const last = page[page.length - 1];
  const nextCursor =
    hasMore && last
      ? Buffer.from(
          JSON.stringify({ createdAt: last.createdAt.toISOString(), id: last.id }),
        ).toString("base64url")
      : null;
  res.json(ListAccountNotificationsResponse.parse({
    notifications: page,
    unreadCount: unreadRow?.count ?? 0,
    totalCount: totalRow?.count ?? 0,
    nextCursor,
  }));
});

router.post("/account/notifications/read-all", async (_req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  await db.update(accountNotifications).set({ readAt: new Date() }).where(
    and(eq(accountNotifications.userId, userId), isNull(accountNotifications.readAt)),
  );
  broadcastNotificationsChanged([userId]);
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
  broadcastNotificationsChanged([userId]);
  res.sendStatus(204);
});

router.delete("/account/notifications/:notificationId", async (req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  const parsed = DeleteAccountNotificationParams.safeParse(req.params);
  if (!parsed.success) throw new AuthError(400, "VALIDATION_ERROR", "Invalid notification.");
  const [deleted] = await db
    .delete(accountNotifications)
    .where(
      and(
        eq(accountNotifications.id, parsed.data.notificationId),
        eq(accountNotifications.userId, userId),
      ),
    )
    .returning({ id: accountNotifications.id });
  if (!deleted) {
    throw new AuthError(404, "NOTIFICATION_NOT_FOUND", "Notification not found.");
  }
  broadcastNotificationsChanged([userId]);
  res.sendStatus(204);
});

export default router;
