import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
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
  "sham_cash",
]);

export const deliveryMethodKindEnum = pgEnum(
  "honeyflow_delivery_method_kind",
  ["standard_city", "intercity_refrigerated", "pickup"],
);

export const deliveryPricingModeEnum = pgEnum(
  "honeyflow_delivery_pricing_mode",
  ["distance_tiers", "per_kilometer", "zones"],
);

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
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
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
    check(
      "honeyflow_delivery_addresses_coords_valid",
      sql`(${table.latitude} IS NULL AND ${table.longitude} IS NULL)
        OR (${table.latitude} BETWEEN -90 AND 90
          AND ${table.longitude} BETWEEN -180 AND 180)`,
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
    feeSyp: numeric("fee_syp", { precision: 12, scale: 2, mode: "string" }),
    currencyCode: productPriceCurrencyEnum("currency_code").default("SYP").notNull(),
    kind: deliveryMethodKindEnum("kind"),
    coverageCityCodes: deliveryCityCodeEnum("coverage_city_codes")
      .array()
      .default(sql`ARRAY[]::honeyflow_delivery_city_code[]`)
      .notNull(),
    originCityCode: deliveryCityCodeEnum("origin_city_code"),
    isOperationallyVerified: boolean("is_operationally_verified")
      .default(false)
      .notNull(),
    coldChainVerified: boolean("cold_chain_verified").default(false).notNull(),
    estimatedMinDays: integer("estimated_min_days"),
    estimatedMaxDays: integer("estimated_max_days"),
    isActive: boolean("is_active").default(false).notNull(),
    isTestFixture: boolean("is_test_fixture").default(false).notNull(),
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
    check(
      "honeyflow_delivery_methods_fee_nonnegative",
      sql`${table.feeSyp} IS NULL OR ${table.feeSyp} >= 0`,
    ),
    check(
      "honeyflow_delivery_methods_estimate_valid",
      sql`(${table.estimatedMinDays} IS NULL OR ${table.estimatedMinDays} > 0)
        AND (${table.estimatedMaxDays} IS NULL OR ${table.estimatedMaxDays} > 0)
        AND (${table.estimatedMinDays} IS NULL OR ${table.estimatedMaxDays} IS NULL
          OR ${table.estimatedMinDays} <= ${table.estimatedMaxDays})`,
    ),
  ],
);

export const deliveryMethodRoutes = pgTable(
  "honeyflow_delivery_method_routes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    deliveryMethodId: uuid("delivery_method_id")
      .notNull()
      .references(() => deliveryMethods.id, { onDelete: "cascade" }),
    destinationCityCode: deliveryCityCodeEnum("destination_city_code").notNull(),
    feeSyp: numeric("fee_syp", { precision: 12, scale: 2, mode: "string" }),
    estimatedMinDays: integer("estimated_min_days"),
    estimatedMaxDays: integer("estimated_max_days"),
    isActive: boolean("is_active").default(false).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_delivery_method_routes_destination_uq").on(
      table.deliveryMethodId,
      table.destinationCityCode,
    ),
    index("honeyflow_delivery_method_routes_active_idx").on(
      table.deliveryMethodId,
      table.isActive,
      table.destinationCityCode,
    ),
    check(
      "honeyflow_delivery_method_routes_fee_nonnegative",
      sql`${table.feeSyp} IS NULL OR ${table.feeSyp} >= 0`,
    ),
    check(
      "honeyflow_delivery_method_routes_estimate_valid",
      sql`(${table.estimatedMinDays} IS NULL OR ${table.estimatedMinDays} > 0)
        AND (${table.estimatedMaxDays} IS NULL OR ${table.estimatedMaxDays} > 0)
        AND (${table.estimatedMinDays} IS NULL OR ${table.estimatedMaxDays} IS NULL
          OR ${table.estimatedMinDays} <= ${table.estimatedMaxDays})`,
    ),
  ],
);

export const deliveryPickupLocations = pgTable(
  "honeyflow_delivery_pickup_locations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    deliveryMethodId: uuid("delivery_method_id")
      .notNull()
      .references(() => deliveryMethods.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 64 }).notNull(),
    nameAr: varchar("name_ar", { length: 160 }).notNull(),
    nameEn: varchar("name_en", { length: 160 }).notNull(),
    cityCode: deliveryCityCodeEnum("city_code").notNull(),
    addressAr: text("address_ar").notNull(),
    addressEn: text("address_en").notNull(),
    operatingHoursAr: text("operating_hours_ar"),
    operatingHoursEn: text("operating_hours_en"),
    eligibleCustomerCityCodes: deliveryCityCodeEnum(
      "eligible_customer_city_codes",
    )
      .array()
      .default(sql`ARRAY[]::honeyflow_delivery_city_code[]`)
      .notNull(),
    isActive: boolean("is_active").default(false).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_delivery_pickup_locations_method_code_uq").on(
      table.deliveryMethodId,
      table.code,
    ),
    index("honeyflow_delivery_pickup_locations_active_city_idx").on(
      table.deliveryMethodId,
      table.isActive,
      table.cityCode,
    ),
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
    isTestFixture: boolean("is_test_fixture").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_payment_methods_code_fixture_uq").on(
      table.code,
      table.isTestFixture,
    ),
    index("honeyflow_payment_methods_active_order_idx").on(
      table.isActive,
      table.sortOrder,
      table.id,
    ),
  ],
);

export const deliveryPricingSettings = pgTable(
  "honeyflow_delivery_pricing_settings",
  {
    id: integer("id").primaryKey(),
    mode: deliveryPricingModeEnum("mode").notNull(),
    isActive: boolean("is_active").default(false).notNull(),
    originLatitude: doublePrecision("origin_latitude"),
    originLongitude: doublePrecision("origin_longitude"),
    maximumDistanceKm: numeric("maximum_distance_km", {
      precision: 9,
      scale: 3,
      mode: "string",
    }),
    baseFeeSyp: numeric("base_fee_syp", {
      precision: 12,
      scale: 2,
      mode: "string",
    }),
    pricePerKmSyp: numeric("price_per_km_syp", {
      precision: 12,
      scale: 2,
      mode: "string",
    }),
    includedDistanceKm: numeric("included_distance_km", {
      precision: 9,
      scale: 3,
      mode: "string",
    }),
    minimumFeeSyp: numeric("minimum_fee_syp", {
      precision: 12,
      scale: 2,
      mode: "string",
    }),
    maximumFeeSyp: numeric("maximum_fee_syp", {
      precision: 12,
      scale: 2,
      mode: "string",
    }),
    revision: integer("revision").default(1).notNull(),
    updatedBy: uuid("updated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check("honeyflow_delivery_pricing_singleton_id", sql`${table.id} = 1`),
    check(
      "honeyflow_delivery_pricing_origin_coords_valid",
      sql`(${table.originLatitude} IS NULL AND ${table.originLongitude} IS NULL)
        OR (${table.originLatitude} BETWEEN -90 AND 90
          AND ${table.originLongitude} BETWEEN -180 AND 180)`,
    ),
    check(
      "honeyflow_delivery_pricing_max_distance_valid",
      sql`${table.maximumDistanceKm} IS NULL OR ${table.maximumDistanceKm} > 0`,
    ),
    check(
      "honeyflow_delivery_pricing_fees_nonnegative",
      sql`(${table.baseFeeSyp} IS NULL OR ${table.baseFeeSyp} >= 0)
        AND (${table.pricePerKmSyp} IS NULL OR ${table.pricePerKmSyp} >= 0)
        AND (${table.includedDistanceKm} IS NULL OR ${table.includedDistanceKm} >= 0)
        AND (${table.minimumFeeSyp} IS NULL OR ${table.minimumFeeSyp} >= 0)
        AND (${table.maximumFeeSyp} IS NULL OR ${table.maximumFeeSyp} >= 0)
        AND (${table.minimumFeeSyp} IS NULL OR ${table.maximumFeeSyp} IS NULL
          OR ${table.minimumFeeSyp} <= ${table.maximumFeeSyp})`,
    ),
    check("honeyflow_delivery_pricing_revision_positive", sql`${table.revision} > 0`),
  ],
);

export const deliveryPricingTiers = pgTable(
  "honeyflow_delivery_pricing_tiers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    settingsId: integer("settings_id")
      .notNull()
      .references(() => deliveryPricingSettings.id, { onDelete: "cascade" }),
    fromKm: numeric("from_km", { precision: 9, scale: 3, mode: "string" }).notNull(),
    toKm: numeric("to_km", { precision: 9, scale: 3, mode: "string" }).notNull(),
    feeSyp: numeric("fee_syp", { precision: 12, scale: 2, mode: "string" }).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("honeyflow_delivery_pricing_tiers_order_idx").on(
      table.settingsId,
      table.sortOrder,
      table.id,
    ),
    check(
      "honeyflow_delivery_pricing_tiers_range_valid",
      sql`${table.fromKm} >= 0 AND ${table.toKm} > ${table.fromKm}`,
    ),
    check("honeyflow_delivery_pricing_tiers_fee_valid", sql`${table.feeSyp} >= 0`),
  ],
);

export const deliveryPricingZones = pgTable(
  "honeyflow_delivery_pricing_zones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    settingsId: integer("settings_id")
      .notNull()
      .references(() => deliveryPricingSettings.id, { onDelete: "cascade" }),
    nameAr: varchar("name_ar", { length: 120 }).notNull(),
    nameEn: varchar("name_en", { length: 120 }).notNull(),
    cityCode: deliveryCityCodeEnum("city_code").notNull(),
    centerLatitude: doublePrecision("center_latitude").notNull(),
    centerLongitude: doublePrecision("center_longitude").notNull(),
    radiusKm: numeric("radius_km", { precision: 9, scale: 3, mode: "string" }).notNull(),
    feeSyp: numeric("fee_syp", { precision: 12, scale: 2, mode: "string" }),
    isActive: boolean("is_active").default(true).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("honeyflow_delivery_pricing_zones_order_idx").on(
      table.settingsId,
      table.cityCode,
      table.isActive,
      table.sortOrder,
    ),
    check(
      "honeyflow_delivery_pricing_zones_coords_valid",
      sql`${table.centerLatitude} BETWEEN -90 AND 90
        AND ${table.centerLongitude} BETWEEN -180 AND 180`,
    ),
    check("honeyflow_delivery_pricing_zones_radius_valid", sql`${table.radiusKm} > 0`),
    check(
      "honeyflow_delivery_pricing_zones_fee_valid",
      sql`(${table.feeSyp} IS NULL OR ${table.feeSyp} >= 0)
        AND (NOT ${table.isActive} OR ${table.feeSyp} IS NOT NULL)`,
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
    paymentConfirmedAt: timestamp("payment_confirmed_at", { withTimezone: true }),
    paymentConfirmedBy: uuid("payment_confirmed_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    paymentMethodCode: paymentMethodCodeEnum("payment_method_code").notNull(),
    paymentMethodNameAr: varchar("payment_method_name_ar", { length: 160 }).notNull(),
    paymentMethodNameEn: varchar("payment_method_name_en", { length: 160 }).notNull(),
    deliveryMethodCode: varchar("delivery_method_code", { length: 64 }).notNull(),
    deliveryMethodNameAr: varchar("delivery_method_name_ar", { length: 160 }).notNull(),
    deliveryMethodNameEn: varchar("delivery_method_name_en", { length: 160 }).notNull(),
    deliveryMethodKind: deliveryMethodKindEnum("delivery_method_kind"),
    deliveryOriginCityCode: deliveryCityCodeEnum("delivery_origin_city_code"),
    deliveryEstimatedMinDays: integer("delivery_estimated_min_days"),
    deliveryEstimatedMaxDays: integer("delivery_estimated_max_days"),
    pickupLocationId: uuid("pickup_location_id").references(
      () => deliveryPickupLocations.id,
      { onDelete: "set null" },
    ),
    pickupLocationCode: varchar("pickup_location_code", { length: 64 }),
    pickupLocationNameAr: varchar("pickup_location_name_ar", { length: 160 }),
    pickupLocationNameEn: varchar("pickup_location_name_en", { length: 160 }),
    pickupLocationCityCode: deliveryCityCodeEnum("pickup_location_city_code"),
    pickupLocationAddressAr: text("pickup_location_address_ar"),
    pickupLocationAddressEn: text("pickup_location_address_en"),
    pickupOperatingHoursAr: text("pickup_operating_hours_ar"),
    pickupOperatingHoursEn: text("pickup_operating_hours_en"),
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
    deliveryDistanceKm: numeric("delivery_distance_km", {
      precision: 9,
      scale: 3,
      mode: "string",
    }),
    deliveryPricingMode: deliveryPricingModeEnum("delivery_pricing_mode"),
    deliveryPricingRevision: integer("delivery_pricing_revision"),
    deliveryPricingSnapshot: jsonb("delivery_pricing_snapshot"),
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
    index("honeyflow_orders_payment_pending_idx").on(
      table.paymentStatus,
      table.status,
      table.createdAt,
    ),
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
export type DeliveryMethodRoute = typeof deliveryMethodRoutes.$inferSelect;
export type DeliveryPickupLocation = typeof deliveryPickupLocations.$inferSelect;
export type PaymentMethod = typeof paymentMethods.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
