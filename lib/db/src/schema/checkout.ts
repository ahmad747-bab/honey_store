import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  text,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { productPriceCurrencyEnum, products } from "./products";

export const deliveryCityCodeEnum = pgEnum("honeyflow_delivery_city_code", [
  "damascus",
  "aleppo",
  "idlib",
  "daraa",
  "homs",
  "hama",
  "latakia",
  "tartus",
  "deir_ez_zor",
  "raqqa",
  "hasakah",
  "quneitra",
  "as_suwayda",
  "rif_dimashq",
]);

export const paymentMethodCodeEnum = pgEnum("honeyflow_payment_method_code", [
  "cash_on_delivery",
]);

export const orderStatusEnum = pgEnum("honeyflow_order_status", [
  "pending_confirmation",
  "cancelled",
  "fulfilled",
]);

export const orderPaymentStatusEnum = pgEnum(
  "honeyflow_order_payment_status",
  ["unpaid", "paid", "failed", "refunded"],
);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date());

export const deliveryAddresses = pgTable(
  "honeyflow_delivery_addresses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    countryCode: varchar("country_code", { length: 2 }).default("SY").notNull(),
    addressLabel: varchar("address_label", { length: 60 }),
    recipientName: varchar("recipient_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    cityCode: deliveryCityCodeEnum("city_code").notNull(),
    area: varchar("area", { length: 160 }).notNull(),
    street: varchar("street", { length: 240 }).notNull(),
    buildingApartment: text("building_apartment"),
    instructions: text("delivery_instructions"),
    details: text("details"),
    isDefault: boolean("is_default").default(false).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("honeyflow_delivery_addresses_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
    uniqueIndex("honeyflow_delivery_addresses_one_default_uq")
      .on(table.userId)
      .where(sql`${table.isDefault}`),
    index("honeyflow_delivery_addresses_user_default_idx").on(
      table.userId,
      table.isDefault,
    ),
  ],
);

export const deliveryMethods = pgTable(
  "honeyflow_delivery_methods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 64 }).notNull(),
    nameAr: varchar("name_ar", { length: 160 }).notNull(),
    nameEn: varchar("name_en", { length: 160 }).notNull(),
    descriptionAr: text("description_ar"),
    descriptionEn: text("description_en"),
    feeSyp: numeric("fee_syp", { precision: 12, scale: 2, mode: "string" }).notNull(),
    currencyCode: productPriceCurrencyEnum("currency_code").default("SYP").notNull(),
    isActive: boolean("is_active").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_delivery_methods_code_uq").on(table.code),
    index("honeyflow_delivery_methods_active_order_idx").on(
      table.isActive,
      table.sortOrder,
      table.id,
    ),
    check("honeyflow_delivery_methods_fee_nonnegative", sql`${table.feeSyp} >= 0`),
  ],
);

export const paymentMethods = pgTable(
  "honeyflow_payment_methods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: paymentMethodCodeEnum("code").notNull(),
    nameAr: varchar("name_ar", { length: 160 }).notNull(),
    nameEn: varchar("name_en", { length: 160 }).notNull(),
    descriptionAr: text("description_ar"),
    descriptionEn: text("description_en"),
    isActive: boolean("is_active").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_payment_methods_code_uq").on(table.code),
    index("honeyflow_payment_methods_active_order_idx").on(
      table.isActive,
      table.sortOrder,
      table.id,
    ),
  ],
);

export const orders = pgTable(
  "honeyflow_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reference: varchar("reference", { length: 32 }).notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    addressId: uuid("address_id").references(() => deliveryAddresses.id, {
      onDelete: "set null",
    }),
    addressSnapshotId: uuid("address_snapshot_id").notNull(),
    addressCountryCode: varchar("address_country_code", { length: 2 })
      .default("SY")
      .notNull(),
    addressLabel: varchar("address_label", { length: 60 }),
    idempotencyKey: varchar("idempotency_key", { length: 120 }).notNull(),
    status: orderStatusEnum("status").default("pending_confirmation").notNull(),
    paymentStatus: orderPaymentStatusEnum("payment_status")
      .default("unpaid")
      .notNull(),
    paymentMethodCode: paymentMethodCodeEnum("payment_method_code").notNull(),
    paymentMethodNameAr: varchar("payment_method_name_ar", { length: 160 }).notNull(),
    paymentMethodNameEn: varchar("payment_method_name_en", { length: 160 }).notNull(),
    deliveryMethodCode: varchar("delivery_method_code", { length: 64 }).notNull(),
    deliveryMethodNameAr: varchar("delivery_method_name_ar", { length: 160 }).notNull(),
    deliveryMethodNameEn: varchar("delivery_method_name_en", { length: 160 }).notNull(),
    recipientName: varchar("recipient_name", { length: 160 }).notNull(),
    recipientPhone: varchar("recipient_phone", { length: 20 }).notNull(),
    cityCode: deliveryCityCodeEnum("city_code").notNull(),
    area: varchar("area", { length: 160 }).notNull(),
    street: varchar("street", { length: 240 }).notNull(),
    buildingApartment: text("address_building_apartment"),
    deliveryInstructions: text("address_delivery_instructions"),
    addressDetails: text("address_details"),
    subtotalSyp: numeric("subtotal_syp", { precision: 12, scale: 2, mode: "string" }).notNull(),
    deliveryFeeSyp: numeric("delivery_fee_syp", { precision: 12, scale: 2, mode: "string" }).notNull(),
    discountSyp: numeric("discount_syp", { precision: 12, scale: 2, mode: "string" }).notNull(),
    totalSyp: numeric("total_syp", { precision: 12, scale: 2, mode: "string" }).notNull(),
    currencyCode: productPriceCurrencyEnum("currency_code").default("SYP").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("honeyflow_orders_reference_uq").on(table.reference),
    uniqueIndex("honeyflow_orders_user_idempotency_uq").on(
      table.userId,
      table.idempotencyKey,
    ),
    index("honeyflow_orders_user_created_idx").on(table.userId, table.createdAt),
    index("honeyflow_orders_status_created_idx").on(table.status, table.createdAt),
    check("honeyflow_orders_amounts_nonnegative", sql`
      ${table.subtotalSyp} >= 0 AND ${table.deliveryFeeSyp} >= 0
      AND ${table.discountSyp} >= 0 AND ${table.totalSyp} >= 0
    `),
    check(
      "honeyflow_orders_total_matches_components",
      sql`${table.totalSyp} = ${table.subtotalSyp} + ${table.deliveryFeeSyp} - ${table.discountSyp}`,
    ),
  ],
);

export const orderItems = pgTable(
  "honeyflow_order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    slug: varchar("slug", { length: 140 }).notNull(),
    nameAr: varchar("name_ar", { length: 180 }).notNull(),
    nameEn: varchar("name_en", { length: 180 }).notNull(),
    imageRef: text("image_ref"),
    unitPriceSyp: numeric("unit_price_syp", { precision: 12, scale: 2, mode: "string" }).notNull(),
    quantity: integer("quantity").notNull(),
    lineTotalSyp: numeric("line_total_syp", { precision: 12, scale: 2, mode: "string" }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index("honeyflow_order_items_order_idx").on(table.orderId, table.id),
    index("honeyflow_order_items_product_idx").on(table.productId),
    check("honeyflow_order_items_quantity_positive", sql`${table.quantity} > 0`),
    check("honeyflow_order_items_amounts_nonnegative", sql`
      ${table.unitPriceSyp} > 0 AND ${table.lineTotalSyp} > 0
    `),
    check(
      "honeyflow_order_items_total_matches_quantity",
      sql`${table.lineTotalSyp} = ${table.unitPriceSyp} * ${table.quantity}`,
    ),
  ],
);

export type DeliveryAddress = typeof deliveryAddresses.$inferSelect;
export type DeliveryMethod = typeof deliveryMethods.$inferSelect;
export type PaymentMethod = typeof paymentMethods.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
