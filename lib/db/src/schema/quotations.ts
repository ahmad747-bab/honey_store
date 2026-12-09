import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { accountTypeEnum, users } from "./auth";
import { products } from "./products";

export const quotationRequestStatusEnum = pgEnum(
  "honeyflow_quotation_request_status",
  ["pending_review", "in_review", "quoted", "closed", "cancelled"],
);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date());

export const quotationRequests = pgTable(
  "honeyflow_quotation_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    referenceNumber: varchar("reference_number", { length: 40 }).notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    professionalAccountType: accountTypeEnum(
      "professional_account_type",
    ).notNull(),
    deliveryCityCode: varchar("delivery_city_code", { length: 40 }).notNull(),
    deliveryCityNameAr: varchar("delivery_city_name_ar", {
      length: 80,
    }).notNull(),
    deliveryCityNameEn: varchar("delivery_city_name_en", {
      length: 80,
    }).notNull(),
    deliveryAddress: text("delivery_address").notNull(),
    deliveryNotes: text("delivery_notes"),
    additionalRequirements: text("additional_requirements"),
    status: quotationRequestStatusEnum("status")
      .default("pending_review")
      .notNull(),
    idempotencyKey: varchar("idempotency_key", { length: 128 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_quotation_requests_ref_uq").on(
      table.referenceNumber,
    ),
    uniqueIndex("honeyflow_quotation_requests_user_idempotency_uq").on(
      table.userId,
      table.idempotencyKey,
    ),
    index("honeyflow_quotation_requests_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
    index("honeyflow_quotation_requests_status_created_idx").on(
      table.status,
      table.createdAt,
    ),
  ],
);

export const quotationRequestItems = pgTable(
  "honeyflow_quotation_request_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    quotationRequestId: uuid("quotation_request_id")
      .notNull()
      .references(() => quotationRequests.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    check(
      "honeyflow_quotation_request_items_quantity_positive",
      sql`${table.quantity} >= 1 AND ${table.quantity} <= 100000`,
    ),
    uniqueIndex("honeyflow_quotation_request_items_req_product_uq").on(
      table.quotationRequestId,
      table.productId,
    ),
    index("honeyflow_quotation_request_items_product_idx").on(table.productId),
  ],
);

export type QuotationRequest = typeof quotationRequests.$inferSelect;
export type NewQuotationRequest = typeof quotationRequests.$inferInsert;
export type QuotationRequestItem = typeof quotationRequestItems.$inferSelect;
export type NewQuotationRequestItem = typeof quotationRequestItems.$inferInsert;
