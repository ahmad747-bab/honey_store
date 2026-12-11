import { boolean, index, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { users } from "./auth";

export const supportInquiryTypeEnum = pgEnum("honeyflow_support_inquiry_type", [
  "general",
  "order_issue",
  "payment_issue",
  "quotation_inquiry",
  "delivery_issue",
  "account_inquiry",
  "complaint_suggestion",
  "other",
]);

export const supportMessageStatusEnum = pgEnum("honeyflow_support_message_status", [
  "new",
  "in_review",
  "awaiting_customer",
  "answered",
  "closed",
]);
export const supportEmailNotificationStatusEnum = pgEnum(
  "honeyflow_support_email_notification_status",
  ["sent", "not_configured", "failed"],
);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date());

export const supportMessages = pgTable(
  "honeyflow_support_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reference: varchar("reference", { length: 32 }).notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    inquiryType: supportInquiryTypeEnum("inquiry_type").notNull(),
    orderReference: varchar("order_reference", { length: 32 }),
    subject: varchar("subject", { length: 120 }).notNull(),
    message: text("message").notNull(),
    status: supportMessageStatusEnum("status").default("new").notNull(),
    emailNotificationStatus: supportEmailNotificationStatusEnum("email_notification_status")
      .default("not_configured")
      .notNull(),
    idempotencyKeyHash: varchar("idempotency_key_hash", { length: 64 }).notNull(),
    requestFingerprint: varchar("request_fingerprint", { length: 64 }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_support_messages_reference_uq").on(table.reference),
    uniqueIndex("honeyflow_support_messages_idempotency_uq").on(table.idempotencyKeyHash),
    index("honeyflow_support_messages_status_created_idx").on(table.status, table.createdAt),
    index("honeyflow_support_messages_type_created_idx").on(table.inquiryType, table.createdAt),
    index("honeyflow_support_messages_email_created_idx").on(table.email, table.createdAt),
    index("honeyflow_support_messages_order_reference_idx").on(table.orderReference),
  ],
);

export const supportMessageReplies = pgTable(
  "honeyflow_support_message_replies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    supportMessageId: uuid("support_message_id")
      .notNull()
      .references(() => supportMessages.id, { onDelete: "cascade" }),
    staffUserId: uuid("staff_user_id").references(() => users.id, { onDelete: "set null" }),
    staffName: varchar("staff_name", { length: 160 }).notNull(),
    message: text("message").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index("honeyflow_support_replies_message_created_idx").on(
      table.supportMessageId,
      table.createdAt,
    ),
  ],
);

export const supportContactSettings = pgTable("honeyflow_support_contact_settings", {
  id: varchar("id", { length: 32 }).primaryKey().default("default"),
  whatsappEnabled: boolean("whatsapp_enabled").default(false).notNull(),
  whatsappNumber: varchar("whatsapp_number", { length: 32 }),
  whatsappDescription: varchar("whatsapp_description", { length: 200 }),
  emailEnabled: boolean("email_enabled").default(false).notNull(),
  supportEmail: varchar("support_email", { length: 254 }),
  emailDescription: varchar("email_description", { length: 200 }),
  phoneEnabled: boolean("phone_enabled").default(false).notNull(),
  customerServicePhone: varchar("customer_service_phone", { length: 32 }),
  phoneDescription: varchar("phone_description", { length: 200 }),
  resendFromEmail: varchar("resend_from_email", { length: 254 }),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type SupportMessage = typeof supportMessages.$inferSelect;
export type SupportMessageReply = typeof supportMessageReplies.$inferSelect;
export type SupportContactSetting = typeof supportContactSettings.$inferSelect;
