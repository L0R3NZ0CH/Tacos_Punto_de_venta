import { generateId } from "@tacoos/shared";
import { integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
import { branches, devices, users } from "./identity.js";

const id = () => text("id").primaryKey().$defaultFn(generateId);

export const auditLogs = sqliteTable("audit_logs", {
  id: id(),
  userId: text("user_id").references(() => users.id),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  beforeJson: text("before_json"),
  afterJson: text("after_json"),
  deviceId: text("device_id"),
  ip: text("ip"),
  severity: text("severity", { enum: ["info", "warning", "critical"] }).notNull().default("info"),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
});

export const settings = sqliteTable(
  "settings",
  {
    id: id(),
    scope: text("scope", { enum: ["org", "branch", "device", "user"] }).notNull(),
    scopeId: text("scope_id").notNull(),
    key: text("key").notNull(),
    valueJson: text("value_json").notNull(),
    updatedBy: text("updated_by").references(() => users.id),
    updatedAt: integer("updated_at").notNull().$defaultFn(Date.now).$onUpdateFn(Date.now),
  },
  (t) => [unique().on(t.scope, t.scopeId, t.key)],
);

export const printers = sqliteTable("printers", {
  id: id(),
  branchId: text("branch_id")
    .notNull()
    .references(() => branches.id),
  deviceId: text("device_id").references(() => devices.id),
  name: text("name").notNull(),
  driver: text("driver", { enum: ["network", "serial", "windows_raw", "pdf"] }).notNull(),
  target: text("target").notNull(),
  paperWidth: text("paper_width", { enum: ["mm58", "mm80"] }).notNull().default("mm80"),
  role: text("role", { enum: ["ticket", "kitchen", "cash_cut"] }).notNull().default("ticket"),
  charsPerLine: integer("chars_per_line").notNull().default(42),
  cut: integer("cut", { mode: "boolean" }).notNull().default(true),
  drawerPulse: integer("drawer_pulse", { mode: "boolean" }).notNull().default(false),
  isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
});

export const printJobs = sqliteTable("print_jobs", {
  id: id(),
  printerId: text("printer_id")
    .notNull()
    .references(() => printers.id),
  kind: text("kind").notNull(),
  payloadJson: text("payload_json").notNull(),
  status: text("status", { enum: ["pending", "printed", "error"] }).notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  error: text("error"),
  printedAt: integer("printed_at"),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
});
