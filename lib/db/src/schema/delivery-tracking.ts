import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { orders } from "./checkout";

export const deliveryAssignmentStatusEnum = pgEnum(
  "honeyflow_delivery_assignment_status",
  [
    "assigned",
    "preparing",
    "out_for_delivery",
    "arrived",
    "delivered",
    "cancelled",
  ],
);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date());

export const deliveryAssignments = pgTable(
  "honeyflow_delivery_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    deliveryAgentId: uuid("delivery_agent_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    assignedBy: uuid("assigned_by").references(() => users.id, {
      onDelete: "set null",
    }),
    status: deliveryAssignmentStatusEnum("status").default("assigned").notNull(),
    trackingActive: boolean("tracking_active").default(false).notNull(),
    trackingStartedAt: timestamp("tracking_started_at", { withTimezone: true }),
    trackingEndedAt: timestamp("tracking_ended_at", { withTimezone: true }),
    destinationLatitude: doublePrecision("destination_latitude"),
    destinationLongitude: doublePrecision("destination_longitude"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_delivery_assignments_order_uq").on(table.orderId),
    index("honeyflow_delivery_assignments_agent_status_idx").on(
      table.deliveryAgentId,
      table.status,
      table.updatedAt,
    ),
    check(
      "honeyflow_delivery_assignments_dest_coords_valid",
      sql`(${table.destinationLatitude} IS NULL AND ${table.destinationLongitude} IS NULL)
        OR (${table.destinationLatitude} BETWEEN -90 AND 90
          AND ${table.destinationLongitude} BETWEEN -180 AND 180)`,
    ),
  ],
);

export const deliveryLocations = pgTable(
  "honeyflow_delivery_locations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    deliveryAssignmentId: uuid("delivery_assignment_id")
      .notNull()
      .references(() => deliveryAssignments.id, { onDelete: "cascade" }),
    deliveryAgentId: uuid("delivery_agent_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    accuracy: doublePrecision("accuracy"),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("honeyflow_delivery_locations_assignment_uq").on(
      table.deliveryAssignmentId,
    ),
    index("honeyflow_delivery_locations_agent_recorded_idx").on(
      table.deliveryAgentId,
      table.recordedAt,
    ),
    check(
      "honeyflow_delivery_locations_coords_valid",
      sql`${table.latitude} BETWEEN -90 AND 90
        AND ${table.longitude} BETWEEN -180 AND 180
        AND (${table.accuracy} IS NULL OR ${table.accuracy} >= 0)`,
    ),
  ],
);

export type DeliveryAssignment = typeof deliveryAssignments.$inferSelect;
export type NewDeliveryAssignment = typeof deliveryAssignments.$inferInsert;
export type DeliveryLocation = typeof deliveryLocations.$inferSelect;
export type NewDeliveryLocation = typeof deliveryLocations.$inferInsert;
