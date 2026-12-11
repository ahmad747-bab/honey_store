import { eq } from "drizzle-orm";
import {
  accountNotificationCategoryEnum,
  accountNotificationEntityTypeEnum,
  accountNotifications,
  db,
  userProfiles,
} from "@workspace/db";

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type AccountNotificationCategory =
  (typeof accountNotificationCategoryEnum.enumValues)[number];
export type AccountNotificationEntityType =
  (typeof accountNotificationEntityTypeEnum.enumValues)[number];

export type CreateAccountNotificationInput = {
  userId: string;
  category: AccountNotificationCategory;
  type: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  relatedEntityType: AccountNotificationEntityType;
  relatedEntityId: string;
  eventKey: string;
};

export async function createAccountNotification(
  tx: DbTransaction,
  input: CreateAccountNotificationInput,
): Promise<string | null> {
  const [profile] = await tx
    .select({ profileInfo: userProfiles.profileInfo })
    .from(userProfiles)
    .where(eq(userProfiles.userId, input.userId))
    .limit(1);
  const preferences = profile?.profileInfo?.notificationPreferences;
  if (
    preferences &&
    typeof preferences === "object" &&
    "inAppNotifications" in preferences &&
    preferences.inAppNotifications === false
  ) {
    return null;
  }

  const [notification] = await tx
    .insert(accountNotifications)
    .values(input)
    .onConflictDoNothing({
      target: [accountNotifications.userId, accountNotifications.eventKey],
    })
    .returning({ id: accountNotifications.id });

  return notification?.id ?? null;
}
