import { createInsertSchema } from "drizzle-zod";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { users } from "./auth";

export const productAvailabilityEnum = pgEnum(
  "honeyflow_product_availability",
  ["available", "unavailable"],
);

export const productStatusEnum = pgEnum("honeyflow_product_status", [
  "draft",
  "published",
  "archived",
]);

export const productWeightUnitEnum = pgEnum("honeyflow_product_weight_unit", [
  "g",
  "kg",
  "ml",
]);
export const productPriceCurrencyEnum = pgEnum("honeyflow_price_currency", [
  "SYP",
]);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date());

export const productCategories = pgTable(
  "honeyflow_product_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 100 }).notNull(),
    nameAr: varchar("name_ar", { length: 160 }).notNull(),
    nameEn: varchar("name_en", { length: 160 }).notNull(),
    descriptionAr: text("description_ar"),
    descriptionEn: text("description_en"),
    iconKey: varchar("icon_key", { length: 80 }),
    imageRef: text("image_ref"),
    imageAltAr: varchar("image_alt_ar", { length: 240 }),
    imageAltEn: varchar("image_alt_en", { length: 240 }),
    isActive: boolean("is_active").default(true).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    updatedBy: uuid("updated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_product_categories_slug_uq").on(table.slug),
    index("honeyflow_product_categories_active_order_idx").on(
      table.isActive,
      table.sortOrder,
      table.id,
    ),
  ],
);

export const productFamilies = pgTable(
  "honeyflow_product_families",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 140 }).notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => productCategories.id, { onDelete: "restrict" }),
    nameAr: varchar("name_ar", { length: 180 }).notNull(),
    nameEn: varchar("name_en", { length: 180 }).notNull(),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    updatedBy: uuid("updated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_product_families_slug_uq").on(table.slug),
    unique("honeyflow_product_families_id_category_uq").on(
      table.id,
      table.categoryId,
    ),
    index("honeyflow_product_families_category_idx").on(
      table.categoryId,
      table.nameAr,
      table.id,
    ),
  ],
);

export type ProductContentItem = {
  label: string;
  text: string;
};

export const products = pgTable(
  "honeyflow_products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 140 }).notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => productCategories.id, { onDelete: "restrict" }),
    familyId: uuid("family_id"),
    sourceSku: varchar("source_sku", { length: 120 }),
    sizeLabelAr: varchar("size_label_ar", { length: 120 }),
    sizeLabelEn: varchar("size_label_en", { length: 120 }),
    nameAr: varchar("name_ar", { length: 180 }).notNull(),
    nameEn: varchar("name_en", { length: 180 }).notNull(),
    descriptionAr: text("description_ar").notNull(),
    descriptionEn: text("description_en").notNull(),
    benefitsAr: jsonb("benefits_ar").$type<ProductContentItem[]>(),
    benefitsEn: jsonb("benefits_en").$type<ProductContentItem[]>(),
    specsAr: jsonb("specs_ar").$type<ProductContentItem[]>(),
    specsEn: jsonb("specs_en").$type<ProductContentItem[]>(),
    isSample: boolean("is_sample").default(false).notNull(),
    weight: integer("weight").notNull(),
    weightUnit: productWeightUnitEnum("weight_unit").notNull(),
    originAr: varchar("origin_ar", { length: 180 }),
    originEn: varchar("origin_en", { length: 180 }),
    retailPrice: numeric("retail_price", {
      precision: 12,
      scale: 2,
      mode: "number",
    }),
    professionalPrice: numeric("professional_price", {
      precision: 12,
      scale: 2,
      mode: "number",
    }),
    priceCurrency: productPriceCurrencyEnum("price_currency"),
    availability: productAvailabilityEnum("availability")
      .default("available")
      .notNull(),
    stockQuantity: integer("stock_quantity"),
    status: productStatusEnum("status").default("draft").notNull(),
    featured: boolean("featured").default(false).notNull(),
    popular: boolean("popular").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    updatedBy: uuid("updated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (table) => [
    foreignKey({
      name: "honeyflow_products_family_category_fk",
      columns: [table.familyId, table.categoryId],
      foreignColumns: [productFamilies.id, productFamilies.categoryId],
    }).onDelete("restrict"),
    check(
      "honeyflow_products_stock_quantity_nonnegative",
      sql`${table.stockQuantity} IS NULL OR ${table.stockQuantity} >= 0`,
    ),
    uniqueIndex("honeyflow_products_slug_uq").on(table.slug),
    uniqueIndex("honeyflow_products_source_sku_uq")
      .on(table.sourceSku)
      .where(sql`${table.sourceSku} is not null`),
    index("honeyflow_products_family_size_idx").on(
      table.familyId,
      table.weightUnit,
      table.weight,
      table.id,
    ),
    index("honeyflow_products_catalog_order_idx").on(
      table.status,
      table.sortOrder,
      table.id,
    ),
    index("honeyflow_products_category_status_idx").on(
      table.categoryId,
      table.status,
      table.availability,
      table.sortOrder,
      table.id,
    ),
    index("honeyflow_products_featured_idx").on(
      table.status,
      table.featured,
      table.sortOrder,
    ),
    index("honeyflow_products_retail_price_idx").on(
      table.status,
      table.availability,
      table.retailPrice,
      table.id,
    ),
    index("honeyflow_products_professional_price_idx").on(
      table.status,
      table.availability,
      table.professionalPrice,
      table.id,
    ),
    index("honeyflow_products_weight_idx").on(
      table.status,
      table.availability,
      table.weightUnit,
      table.weight,
      table.id,
    ),
    index("honeyflow_products_created_at_idx").on(
      table.status,
      table.availability,
      table.createdAt,
      table.id,
    ),
    index("honeyflow_products_name_ar_idx").on(
      table.status,
      table.availability,
      table.nameAr,
      table.id,
    ),
    index("honeyflow_products_name_en_idx").on(
      table.status,
      table.availability,
      table.nameEn,
      table.id,
    ),
  ],
);

export const productImages = pgTable(
  "honeyflow_product_images",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    // Keep bytes out of PostgreSQL; future Expo uploads should use App Storage and save its public URL here.
    imageRef: text("image_ref").notNull(),
    altAr: varchar("alt_ar", { length: 240 }),
    altEn: varchar("alt_en", { length: 240 }),
    isPrimary: boolean("is_primary").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_product_images_product_ref_uq").on(
      table.productId,
      table.imageRef,
    ),
    index("honeyflow_product_images_product_order_idx").on(
      table.productId,
      table.isPrimary,
      table.sortOrder,
      table.id,
    ),
  ],
);

export const insertProductCategorySchema = createInsertSchema(
  productCategories,
).omit({ id: true, createdAt: true, updatedAt: true });
export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const insertProductImageSchema = createInsertSchema(productImages).omit({
  id: true,
  createdAt: true,
});

export type ProductCategory = typeof productCategories.$inferSelect;
export type NewProductCategory = z.infer<typeof insertProductCategorySchema>;
export const insertProductFamilySchema = createInsertSchema(
  productFamilies,
).omit({ id: true, createdAt: true, updatedAt: true });
export type ProductFamily = typeof productFamilies.$inferSelect;
export type NewProductFamily = z.infer<typeof insertProductFamilySchema>;
export type Product = typeof products.$inferSelect;
export type NewProduct = z.infer<typeof insertProductSchema>;
export type ProductImage = typeof productImages.$inferSelect;
export type NewProductImage = z.infer<typeof insertProductImageSchema>;
