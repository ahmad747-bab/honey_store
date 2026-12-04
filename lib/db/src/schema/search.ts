import {
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./auth";

export const recentSearches = pgTable(
  "honeyflow_recent_searches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    query: varchar("query", { length: 120 }).notNull(),
    normalizedQuery: varchar("normalized_query", { length: 120 }).notNull(),
    searchedAt: timestamp("searched_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("honeyflow_recent_searches_user_query_uq").on(
      table.userId,
      table.normalizedQuery,
    ),
    index("honeyflow_recent_searches_user_time_idx").on(
      table.userId,
      table.searchedAt,
    ),
  ],
);

export type RecentSearch = typeof recentSearches.$inferSelect;
export type NewRecentSearch = typeof recentSearches.$inferInsert;
