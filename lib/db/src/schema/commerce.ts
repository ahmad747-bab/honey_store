import {
  check,
  index,
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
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
