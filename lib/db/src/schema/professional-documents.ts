import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { accountApprovals, users } from "./auth";

export const documentReviewStatusEnum = pgEnum("document_review_status", [
  "submitted",
  "approved",
  "rejected",
]);

export const professionalDocuments = pgTable(
  "honeyflow_professional_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    approvalId: uuid("approval_id")
      .notNull()
      .references(() => accountApprovals.id, { onDelete: "cascade" }),
    documentType: varchar("document_type", { length: 64 })
      .default("pharmacist_license")
      .notNull(),
    storageProvider: varchar("storage_provider", { length: 32 }).notNull(),
    storageKey: text("storage_key").notNull(),
    originalFilename: varchar("original_filename", { length: 255 }).notNull(),
    mimeType: varchar("mime_type", { length: 100 }).notNull(),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    reviewStatus: documentReviewStatusEnum("review_status")
      .default("submitted")
      .notNull(),
    reviewNotes: text("review_notes"),
    reviewedBy: uuid("reviewed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    supersededAt: timestamp("superseded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("honeyflow_pro_docs_storage_key_uq").on(table.storageKey),
    index("honeyflow_pro_docs_user_idx").on(table.userId, table.createdAt),
    index("honeyflow_pro_docs_approval_idx").on(table.approvalId, table.reviewStatus),
  ],
);

export const professionalApplicationReviews = pgTable(
  "honeyflow_professional_application_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    approvalId: uuid("approval_id")
      .notNull()
      .references(() => accountApprovals.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reviewerId: uuid("reviewer_id").references(() => users.id, {
      onDelete: "set null",
    }),
    decision: varchar("decision", { length: 16 }).notNull(),
    reviewNotes: text("review_notes").notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("honeyflow_pro_app_reviews_approval_idx").on(
      table.approvalId,
      table.reviewedAt,
    ),
    index("honeyflow_pro_app_reviews_user_idx").on(table.userId, table.reviewedAt),
  ],
);

export type ProfessionalDocument = typeof professionalDocuments.$inferSelect;
export type DocumentReviewStatus =
  (typeof documentReviewStatusEnum.enumValues)[number];
