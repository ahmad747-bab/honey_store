import {
  check,
  index,
  integer,
  numeric,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./auth";
import { products } from "./products";

export const cartItems = pgTable(
  "honeyflow_cart_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    quantity: integer("quantity").default(1).notNull(),
    unitPriceSnapshotSyp: numeric("unit_price_snapshot_syp", {
      precision: 12,
      scale: 2,
      mode: "string",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("honeyflow_cart_items_user_product_uq").on(
      table.userId,
      table.productId,
    ),
    index("honeyflow_cart_items_user_idx").on(table.userId, table.updatedAt),
    check("honeyflow_cart_items_quantity_positive", sql`${table.quantity} > 0`),
  ],
);

export const cartMergeReceipts = pgTable(
  "honeyflow_cart_merge_receipts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mergeId: varchar("merge_id", { length: 120 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("honeyflow_cart_merge_receipts_user_merge_uq").on(
      table.userId,
      table.mergeId,
    ),
  ],
);

export const wishlistItems = pgTable(
  "honeyflow_wishlist_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("honeyflow_wishlist_items_user_product_uq").on(
      table.userId,
      table.productId,
    ),
    index("honeyflow_wishlist_items_user_idx").on(table.userId, table.createdAt),
  ],
);
