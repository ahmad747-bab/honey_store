import { and, desc, eq, notInArray } from "drizzle-orm";
import type {
  RecentSearchItem,
  RecentSearchesResult,
} from "@workspace/api-zod";
import { db, recentSearches, users } from "@workspace/db";

const maxRecentSearches = 10;

export class SearchHistoryError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "SearchHistoryError";
  }
}

function toRecentSearchItem(row: {
  id: string;
  query: string;
  searchedAt: Date;
}): RecentSearchItem {
  return {
    id: row.id,
    query: row.query,
    searchedAt: row.searchedAt,
  };
}

function normalizeSearchTerm(value: string): {
  query: string;
  normalizedQuery: string;
} {
  const query = value
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/gu, " ")
    .trim();
  if (query.length < 2) {
    throw new SearchHistoryError(
      "SEARCH_QUERY_TOO_SHORT",
      400,
      "Search terms must contain at least two characters.",
    );
  }
  if (query.length > 120) {
    throw new SearchHistoryError(
      "SEARCH_QUERY_TOO_LONG",
      400,
      "Search terms cannot exceed 120 characters.",
    );
  }
  return { query, normalizedQuery: query.toLowerCase() };
}

export async function listUserRecentSearches(
  userId: string,
): Promise<RecentSearchesResult> {
  const rows = await db
    .select({
      id: recentSearches.id,
      query: recentSearches.query,
      searchedAt: recentSearches.searchedAt,
    })
    .from(recentSearches)
    .where(eq(recentSearches.userId, userId))
    .orderBy(desc(recentSearches.searchedAt), desc(recentSearches.id))
    .limit(maxRecentSearches);
  return { items: rows.map(toRecentSearchItem) };
}

export async function saveUserRecentSearch(
  userId: string,
  input: string,
): Promise<{ item: RecentSearchItem }> {
  const { query, normalizedQuery } = normalizeSearchTerm(input);
  const item = await db.transaction(async (tx) => {
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    const [latestSearch] = await tx
      .select({ searchedAt: recentSearches.searchedAt })
      .from(recentSearches)
      .where(eq(recentSearches.userId, userId))
      .orderBy(desc(recentSearches.searchedAt), desc(recentSearches.id))
      .limit(1);
    const now = Date.now();
    const searchedAt = new Date(
      Math.max(now, (latestSearch?.searchedAt.getTime() ?? 0) + 1),
    );
    const [saved] = await tx
      .insert(recentSearches)
      .values({ userId, query, normalizedQuery, searchedAt })
      .onConflictDoUpdate({
        target: [recentSearches.userId, recentSearches.normalizedQuery],
        set: { query, searchedAt },
      })
      .returning({
        id: recentSearches.id,
        query: recentSearches.query,
        searchedAt: recentSearches.searchedAt,
      });

    const keep = tx
      .select({ id: recentSearches.id })
      .from(recentSearches)
      .where(eq(recentSearches.userId, userId))
      .orderBy(desc(recentSearches.searchedAt), desc(recentSearches.id))
      .limit(maxRecentSearches);
    await tx
      .delete(recentSearches)
      .where(
        and(
          eq(recentSearches.userId, userId),
          notInArray(recentSearches.id, keep),
        ),
      );
    return saved;
  });
  return { item: toRecentSearchItem(item) };
}

export async function removeUserRecentSearch(
  userId: string,
  id: string,
): Promise<void> {
  await db
    .delete(recentSearches)
    .where(and(eq(recentSearches.userId, userId), eq(recentSearches.id, id)));
}

export async function clearUserRecentSearches(userId: string): Promise<void> {
  await db.delete(recentSearches).where(eq(recentSearches.userId, userId));
}
