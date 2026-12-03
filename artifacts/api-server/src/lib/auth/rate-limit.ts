import { lt, sql } from "drizzle-orm";
import { authRateLimits, db } from "@workspace/db";
import { hashSecret } from "./crypto";
import { AuthError } from "./errors";

let lastCleanupAt = 0;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

export async function enforceRateLimit(options: {
  action: string;
  subject: string;
  limit: number;
  windowMs: number;
}): Promise<void> {
  const now = new Date();
  const cutoff = new Date(now.getTime() - options.windowMs);
  const expiresAt = new Date(now.getTime() + options.windowMs);
  const bucketHash = hashSecret(`${options.action}:${options.subject}`);

  const [bucket] = await db
    .insert(authRateLimits)
    .values({
      bucketHash,
      action: options.action,
      attemptCount: 1,
      windowStartedAt: now,
      expiresAt,
    })
    .onConflictDoUpdate({
      target: authRateLimits.bucketHash,
      set: {
        attemptCount: sql`CASE WHEN ${authRateLimits.windowStartedAt} <= ${cutoff} THEN 1 ELSE ${authRateLimits.attemptCount} + 1 END`,
        windowStartedAt: sql`CASE WHEN ${authRateLimits.windowStartedAt} <= ${cutoff} THEN ${now} ELSE ${authRateLimits.windowStartedAt} END`,
        expiresAt: sql`CASE WHEN ${authRateLimits.windowStartedAt} <= ${cutoff} THEN ${expiresAt} ELSE ${authRateLimits.expiresAt} END`,
      },
    })
    .returning({ attemptCount: authRateLimits.attemptCount });

  if (bucket && bucket.attemptCount > options.limit) {
    throw new AuthError(
      429,
      "RATE_LIMITED",
      "Too many requests. Please wait before trying again.",
    );
  }

  if (Date.now() - lastCleanupAt >= CLEANUP_INTERVAL_MS) {
    lastCleanupAt = Date.now();
    await db
      .delete(authRateLimits)
      .where(lt(authRateLimits.expiresAt, now));
  }
}
