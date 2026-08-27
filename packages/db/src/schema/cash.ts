import { generateId } from "@tacoos/shared";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { branches, devices, users } from "./identity.js";

const id = () => text("id").primaryKey().$defaultFn(generateId);

export const cashSessions = sqliteTable("cash_sessions", {
  id: id(),
  branchId: text("branch_id")
    .notNull()
    .references(() => branches.id),
  deviceId: text("device_id").references(() => devices.id),
  openedBy: text("opened_by")
    .notNull()
    .references(() => users.id),
  openingFloatCents: integer("opening_float_cents").notNull().default(0),
  closedBy: text("closed_by").references(() => users.id),
  expectedCashCents: integer("expected_cash_cents"),
  countedCashCents: integer("counted_cash_cents"),
  differenceCents: integer("difference_cents"),
  expectedCardCents: integer("expected_card_cents"),
  expectedTransferCents: integer("expected_transfer_cents"),
  status: text("status", { enum: ["open", "closed"] }).notNull().default("open"),
  openedAt: integer("opened_at").notNull().$defaultFn(Date.now),
  closedAt: integer("closed_at"),
});

export const cashMovements = sqliteTable("cash_movements", {
  id: id(),
  cashSessionId: text("cash_session_id")
    .notNull()
    .references(() => cashSessions.id),
  type: text("type", { enum: ["fondo", "entrada", "retiro", "gasto", "propina"] }).notNull(),
  amountCents: integer("amount_cents").notNull(),
  concept: text("concept"),
  category: text("category"),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  authorizedBy: text("authorized_by").references(() => users.id),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
});
