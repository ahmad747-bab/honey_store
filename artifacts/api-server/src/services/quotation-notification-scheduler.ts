import { and, eq, gte, inArray, lt } from "drizzle-orm";
import { db, quotationRequests, quotationStatusHistory } from "@workspace/db";
import { logger } from "../lib/logger";
import { broadcastNotificationsChanged } from "../lib/notification-realtime";
import { createAccountNotification } from "./account-notification-service";

const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;
const SWEEP_INTERVAL_MS = 15 * 60 * 1000;
const MAX_REMINDERS_PER_SWEEP = 200;
const MAX_EXPIRATIONS_PER_SWEEP = 100;

export async function runQuotationNotificationSweep(
  now = new Date(),
  scopedQuotationIds?: string[],
) {
  if (scopedQuotationIds?.length === 0) return { recipients: 0 };
  const scope = scopedQuotationIds
    ? [inArray(quotationRequests.id, scopedQuotationIds)]
    : [];
  const recipients = await db.transaction(async (tx) => {
    const userIds = new Set<string>();
    const reminderUntil = new Date(now.getTime() + REMINDER_WINDOW_MS);
    const expiring = await tx
      .select({
        id: quotationRequests.id,
        userId: quotationRequests.userId,
        referenceNumber: quotationRequests.referenceNumber,
        expiresAt: quotationRequests.expiresAt,
      })
      .from(quotationRequests)
      .where(
        and(
          eq(quotationRequests.quotationStatus, "READY_FOR_CUSTOMER"),
          gte(quotationRequests.expiresAt, now),
          lt(quotationRequests.expiresAt, reminderUntil),
          ...scope,
        ),
      )
      .limit(MAX_REMINDERS_PER_SWEEP);

    for (const row of expiring) {
      if (!row.expiresAt) continue;
      await createAccountNotification(tx, {
        userId: row.userId,
        category: "offers",
        type: "quotation_expiring_soon",
        titleAr: "اقترب انتهاء صلاحية عرض السعر",
        titleEn: "Your quotation is expiring soon",
        bodyAr: `ينتهي عرض السعر ${row.referenceNumber} خلال 24 ساعة.`,
        bodyEn: `Quotation ${row.referenceNumber} expires within 24 hours.`,
        relatedEntityType: "quotation",
        relatedEntityId: row.id,
        eventKey: `quotation:${row.id}:expiring:${row.expiresAt.toISOString()}`,
      });
      userIds.add(row.userId);
    }

    const expired = await tx
      .select({
        id: quotationRequests.id,
        userId: quotationRequests.userId,
        referenceNumber: quotationRequests.referenceNumber,
      })
      .from(quotationRequests)
      .where(
        and(
          eq(quotationRequests.quotationStatus, "READY_FOR_CUSTOMER"),
          lt(quotationRequests.expiresAt, now),
          ...scope,
        ),
      )
      .for("update", { skipLocked: true })
      .limit(MAX_EXPIRATIONS_PER_SWEEP);

    for (const row of expired) {
      const [updated] = await tx
        .update(quotationRequests)
        .set({ quotationStatus: "EXPIRED" })
        .where(
          and(
            eq(quotationRequests.id, row.id),
            eq(quotationRequests.quotationStatus, "READY_FOR_CUSTOMER"),
          ),
        )
        .returning({ id: quotationRequests.id });
      if (!updated) continue;

      const [history] = await tx
        .insert(quotationStatusHistory)
        .values({
          quotationRequestId: row.id,
          fromStatus: "READY_FOR_CUSTOMER",
          toStatus: "EXPIRED",
          actorUserId: null,
          note: "Quotation expired",
        })
        .returning({ id: quotationStatusHistory.id });
      await createAccountNotification(tx, {
        userId: row.userId,
        category: "offers",
        type: "quotation_expired",
        titleAr: "انتهت صلاحية عرض السعر",
        titleEn: "Your quotation expired",
        bodyAr: `انتهت صلاحية عرض السعر ${row.referenceNumber}.`,
        bodyEn: `Quotation ${row.referenceNumber} has expired.`,
        relatedEntityType: "quotation",
        relatedEntityId: row.id,
        eventKey: `quotation:${row.id}:expired:${history.id}`,
      });
      userIds.add(row.userId);
    }

    return [...userIds];
  });

  if (recipients.length > 0) broadcastNotificationsChanged(recipients);
  return { recipients: recipients.length };
}

let schedulerStarted = false;

export function startQuotationNotificationScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;
  const runSweep = () => {
    void runQuotationNotificationSweep().catch((err) => {
      logger.error({ err }, "Quotation notification sweep failed");
    });
  };
  runSweep();
  const timer = setInterval(runSweep, SWEEP_INTERVAL_MS);
  timer.unref();
}
