import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { accountTypeEnum, users } from "./auth";
import { productPriceCurrencyEnum, products } from "./products";

export const quotationRequestStatusEnum = pgEnum(
  "honeyflow_quotation_request_status",
  ["pending_review", "in_review", "quoted", "closed", "cancelled"],
);

export const quotationStatusEnum = pgEnum("honeyflow_quotation_status", [
  "PENDING_REVIEW",
  "READY_FOR_CUSTOMER",
  "ACCEPTED",
  "REVISION_REQUESTED",
  "REJECTED",
  "EXPIRED",
]);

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
    quotationStatus: quotationStatusEnum("quotation_status")
      .default("PENDING_REVIEW")
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    subtotalSyp: numeric("subtotal_syp", {
      precision: 14,
      scale: 2,
      mode: "string",
    }),
    discountSyp: numeric("discount_syp", {
      precision: 14,
      scale: 2,
      mode: "string",
    }),
    deliveryFeeSyp: numeric("delivery_fee_syp", {
      precision: 14,
      scale: 2,
      mode: "string",
    }),
    additionalChargesSyp: numeric("additional_charges_syp", {
      precision: 14,
      scale: 2,
      mode: "string",
    }),
    totalSyp: numeric("total_syp", {
      precision: 14,
      scale: 2,
      mode: "string",
    }),
    currencyCode: productPriceCurrencyEnum("currency_code")
      .default("SYP")
      .notNull(),
    adminNotes: text("admin_notes"),
    pricedBy: uuid("priced_by").references(() => users.id, {
      onDelete: "set null",
    }),
    pricedAt: timestamp("priced_at", { withTimezone: true }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    acceptedBy: uuid("accepted_by").references(() => users.id, {
      onDelete: "set null",
    }),
    rejectedAt: timestamp("rejected_at", { withTimezone: true }),
    rejectedBy: uuid("rejected_by").references(() => users.id, {
      onDelete: "set null",
    }),
    rejectionReason: text("rejection_reason"),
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
    index("honeyflow_quotation_requests_qstatus_created_idx").on(
      table.quotationStatus,
      table.createdAt,
    ),
    index("honeyflow_quotation_requests_qstatus_expiry_idx").on(
      table.quotationStatus,
      table.expiresAt,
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
    approvedQuantity: integer("approved_quantity"),
    unitPriceSyp: numeric("unit_price_syp", {
      precision: 14,
      scale: 2,
      mode: "string",
    }),
    lineTotalSyp: numeric("line_total_syp", {
      precision: 14,
      scale: 2,
      mode: "string",
    }),
    createdAt: createdAt(),
  },
  (table) => [
    check(
      "honeyflow_quotation_request_items_quantity_positive",
      sql`${table.quantity} >= 1 AND ${table.quantity} <= 100000`,
    ),
    check(
      "honeyflow_quotation_request_items_approved_qty_positive",
      sql`${table.approvedQuantity} IS NULL OR (${table.approvedQuantity} >= 1 AND ${table.approvedQuantity} <= 100000)`,
    ),
    uniqueIndex("honeyflow_quotation_request_items_req_product_uq").on(
      table.quotationRequestId,
      table.productId,
    ),
    index("honeyflow_quotation_request_items_product_idx").on(table.productId),
  ],
);

export const quotationModificationRequests = pgTable(
  "honeyflow_quotation_modification_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    quotationRequestId: uuid("quotation_request_id")
      .notNull()
      .references(() => quotationRequests.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    previousStatus: quotationStatusEnum("previous_status").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index("honeyflow_quotation_mod_req_qid_created_idx").on(
      table.quotationRequestId,
      table.createdAt,
    ),
  ],
);

export const quotationStatusHistory = pgTable(
  "honeyflow_quotation_status_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    quotationRequestId: uuid("quotation_request_id")
      .notNull()
      .references(() => quotationRequests.id, { onDelete: "cascade" }),
    fromStatus: quotationStatusEnum("from_status"),
    toStatus: quotationStatusEnum("to_status").notNull(),
    actorUserId: uuid("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    note: text("note"),
    createdAt: createdAt(),
  },
  (table) => [
    index("honeyflow_quotation_history_qid_created_idx").on(
      table.quotationRequestId,
      table.createdAt,
    ),
  ],
);

export type QuotationRequest = typeof quotationRequests.$inferSelect;
export type NewQuotationRequest = typeof quotationRequests.$inferInsert;
export type QuotationRequestItem = typeof quotationRequestItems.$inferSelect;
export type NewQuotationRequestItem = typeof quotationRequestItems.$inferInsert;
export type QuotationModificationRequest =
  typeof quotationModificationRequests.$inferSelect;
export type QuotationStatusHistoryEntry =
  typeof quotationStatusHistory.$inferSelect;
