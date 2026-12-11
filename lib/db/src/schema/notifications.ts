import {
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { users } from "./auth";

export const accountNotificationCategoryEnum = pgEnum(
  "honeyflow_account_notification_category",
  ["orders", "delivery", "account", "offers"],
);

export const accountNotificationEntityTypeEnum = pgEnum(
  "honeyflow_account_notification_entity_type",
  ["order", "delivery", "account", "quotation"],
);

// Stored in-app notifications only. No push-delivery claim or client creation endpoint.
export const accountNotifications = pgTable("honeyflow_account_notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  category: accountNotificationCategoryEnum("category").default("orders").notNull(),
  type: varchar("type", { length: 64 }).default("order_received").notNull(),
  titleAr: text("title_ar").notNull(),
  titleEn: text("title_en").notNull(),
  bodyAr: text("body_ar").notNull(),
  bodyEn: text("body_en").notNull(),
  relatedEntityType: accountNotificationEntityTypeEnum("related_entity_type"),
  relatedEntityId: uuid("related_entity_id"),
  eventKey: varchar("event_key", { length: 180 }),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("honeyflow_notifications_user_created_idx").on(table.userId, table.createdAt),
  index("honeyflow_notifications_user_category_created_idx").on(
    table.userId,
    table.category,
    table.createdAt,
  ),
  uniqueIndex("honeyflow_notifications_user_event_key_uq").on(
    table.userId,
    table.eventKey,
  ),
]);

export const insertAccountNotificationSchema = createInsertSchema(accountNotifications).omit({ id: true, createdAt: true });
export type AccountNotificationRow = typeof accountNotifications.$inferSelect;
export type NewAccountNotification = typeof accountNotifications.$inferInsert;
