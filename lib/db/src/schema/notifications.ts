import { pgTable, uuid, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { users } from "./auth";

// Stored in-app messages only. No push-delivery claim or client creation endpoint.
export const accountNotifications = pgTable("honeyflow_account_notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  titleAr: text("title_ar").notNull(),
  titleEn: text("title_en").notNull(),
  bodyAr: text("body_ar").notNull(),
  bodyEn: text("body_en").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("honeyflow_notifications_user_created_idx").on(table.userId, table.createdAt),
]);

export const insertAccountNotificationSchema = createInsertSchema(accountNotifications).omit({ id: true, createdAt: true });
export type AccountNotificationRow = typeof accountNotifications.$inferSelect;
