import { generateId } from "@tacoos/shared";
import { integer, primaryKey, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey().$defaultFn(generateId);
const timestamps = {
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
  updatedAt: integer("updated_at")
    .notNull()
    .$defaultFn(Date.now)
    .$onUpdateFn(Date.now),
};

export const organizations = sqliteTable("organizations", {
  id: id(),
  name: text("name").notNull(),
  legalName: text("legal_name"),
  rfc: text("rfc"),
  ...timestamps,
});

export const branches = sqliteTable("branches", {
  id: id(),
  orgId: text("org_id")
    .notNull()
    .references(() => organizations.id),
  name: text("name").notNull(),
  address: text("address"),
  phone: text("phone"),
  timezone: text("timezone").notNull().default("America/Mexico_City"),
  businessDayCutoffMin: integer("business_day_cutoff_min").notNull().default(300),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  ...timestamps,
});

export const roles = sqliteTable("roles", {
  id: id(),
  orgId: text("org_id")
    .notNull()
    .references(() => organizations.id),
  key: text("key").notNull(),
  name: text("name").notNull(),
  isSystem: integer("is_system", { mode: "boolean" }).notNull().default(false),
  ...timestamps,
}, (t) => [unique().on(t.orgId, t.key)]);

export const permissions = sqliteTable("permissions", {
  key: text("key").primaryKey(),
  module: text("module").notNull(),
  description: text("description").notNull(),
});

export const rolePermissions = sqliteTable(
  "role_permissions",
  {
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id),
    permissionKey: text("permission_key")
      .notNull()
      .references(() => permissions.key),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionKey] })],
);

export const userPermissions = sqliteTable(
  "user_permissions",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    permissionKey: text("permission_key")
      .notNull()
      .references(() => permissions.key),
    effect: text("effect", { enum: ["allow", "deny"] }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.permissionKey] })],
);

export const users = sqliteTable(
  "users",
  {
    id: id(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id),
    username: text("username").notNull(),
    passwordHash: text("password_hash").notNull(),
    pinHash: text("pin_hash"),
    fullName: text("full_name").notNull(),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id),
    mustChangePassword: integer("must_change_password", { mode: "boolean" }).notNull().default(true),
    failedAttempts: integer("failed_attempts").notNull().default(0),
    lockedUntil: integer("locked_until"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    deletedAt: integer("deleted_at"),
    ...timestamps,
  },
  (t) => [unique().on(t.orgId, t.username)],
);

export const devices = sqliteTable("devices", {
  id: id(),
  branchId: text("branch_id")
    .notNull()
    .references(() => branches.id),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["desktop", "mobile", "kds"] }).notNull(),
  tokenHash: text("token_hash").notNull(),
  approvedAt: integer("approved_at"),
  lastSeenAt: integer("last_seen_at"),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
});

export const refreshTokens = sqliteTable("refresh_tokens", {
  id: id(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  deviceId: text("device_id").references(() => devices.id),
  tokenHash: text("token_hash").notNull(),
  expiresAt: integer("expires_at").notNull(),
  revokedAt: integer("revoked_at"),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
});
