import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const accountTypeEnum = pgEnum("honeyflow_account_type", [
  "customer",
  "merchant",
  "pharmacist",
  "delivery_agent",
  "admin",
]);

export const accountStatusEnum = pgEnum("honeyflow_account_status", [
  "pending_verification",
  "pending_approval",
  "active",
  "suspended",
]);

export const approvalStatusEnum = pgEnum("honeyflow_approval_status", [
  "pending",
  "approved",
  "rejected",
]);

export const verificationPurposeEnum = pgEnum("honeyflow_verification_purpose", [
  "registration",
  "password_reset",
]);

export const verificationChannelEnum = pgEnum("honeyflow_verification_channel", [
  "email",
  "phone",
]);

export const verificationTokenKindEnum = pgEnum(
  "honeyflow_verification_token_kind",
  ["code", "reset_token"],
);

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date());

export const users = pgTable(
  "honeyflow_users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    accountType: accountTypeEnum("account_type").notNull(),
    status: accountStatusEnum("status").default("pending_verification").notNull(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    phoneVerified: boolean("phone_verified").default(false).notNull(),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_users_email_uq").on(table.email),
    uniqueIndex("honeyflow_users_phone_uq").on(table.phone),
    index("honeyflow_users_type_status_idx").on(table.accountType, table.status),
  ],
);

export const userProfiles = pgTable(
  "honeyflow_user_profiles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    city: varchar("city", { length: 120 }).notNull(),
    address: text("address"),
    businessName: varchar("business_name", { length: 180 }),
    licenseNumber: varchar("license_number", { length: 120 }),
    profileInfo: jsonb("profile_info").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("honeyflow_profiles_city_idx").on(table.city)],
);

export const accountApprovals = pgTable(
  "honeyflow_account_approvals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    status: approvalStatusEnum("status").default("pending").notNull(),
    reviewNotes: text("review_notes"),
    reviewedBy: uuid("reviewed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("honeyflow_approvals_status_idx").on(table.status, table.createdAt),
    index("honeyflow_approvals_reviewer_idx").on(table.reviewedBy),
  ],
);

export const verificationTokens = pgTable(
  "honeyflow_verification_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    purpose: verificationPurposeEnum("purpose").notNull(),
    channel: verificationChannelEnum("channel").notNull(),
    tokenKind: verificationTokenKindEnum("token_kind").default("code").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    attemptCount: integer("attempt_count").default(0).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_verification_token_hash_uq").on(table.tokenHash),
    index("honeyflow_verification_user_purpose_idx").on(
      table.userId,
      table.purpose,
      table.createdAt,
    ),
    index("honeyflow_verification_expiry_idx").on(table.expiresAt),
  ],
);

export const authSessions = pgTable(
  "honeyflow_auth_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: createdAt(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    ipHash: varchar("ip_hash", { length: 64 }),
    userAgent: varchar("user_agent", { length: 512 }),
  },
  (table) => [
    uniqueIndex("honeyflow_auth_session_token_uq").on(table.tokenHash),
    index("honeyflow_auth_sessions_user_expiry_idx").on(
      table.userId,
      table.expiresAt,
    ),
  ],
);

export const authRateLimits = pgTable(
  "honeyflow_auth_rate_limits",
  {
    bucketHash: varchar("bucket_hash", { length: 64 }).primaryKey(),
    action: varchar("action", { length: 48 }).notNull(),
    attemptCount: integer("attempt_count").notNull(),
    windowStartedAt: timestamp("window_started_at", {
      withTimezone: true,
    }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("honeyflow_auth_rate_expiry_idx").on(table.expiresAt),
    index("honeyflow_auth_rate_action_idx").on(table.action),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type UserProfile = typeof userProfiles.$inferSelect;
export type AccountApproval = typeof accountApprovals.$inferSelect;
export type VerificationToken = typeof verificationTokens.$inferSelect;
export type AuthSession = typeof authSessions.$inferSelect;
