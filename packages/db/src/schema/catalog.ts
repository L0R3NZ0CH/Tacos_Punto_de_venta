import { generateId } from "@tacoos/shared";
import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { branches, users } from "./identity.js";

const id = () => text("id").primaryKey().$defaultFn(generateId);
const timestamps = {
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
  updatedAt: integer("updated_at")
    .notNull()
    .$defaultFn(Date.now)
    .$onUpdateFn(Date.now),
};

export const categories = sqliteTable("categories", {
  id: id(),
  branchId: text("branch_id")
    .notNull()
    .references(() => branches.id),
  name: text("name").notNull(),
  color: text("color"),
  sortOrder: integer("sort_order").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  deletedAt: integer("deleted_at"),
  ...timestamps,
});

export const products = sqliteTable("products", {
  id: id(),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id),
  sku: text("sku"),
  name: text("name").notNull(),
  description: text("description"),
  imagePath: text("image_path"),
  priceCents: integer("price_cents").notNull(),
  costCents: integer("cost_cents").notNull().default(0),
  taxRateBp: integer("tax_rate_bp").notNull().default(1600),
  taxIncluded: integer("tax_included", { mode: "boolean" }).notNull().default(true),
  available: integer("available", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  deletedAt: integer("deleted_at"),
  ...timestamps,
});

export const priceHistory = sqliteTable("price_history", {
  id: id(),
  productId: text("product_id")
    .notNull()
    .references(() => products.id),
  oldPriceCents: integer("old_price_cents").notNull(),
  newPriceCents: integer("new_price_cents").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  reason: text("reason"),
  changedAt: integer("changed_at").notNull().$defaultFn(Date.now),
});

export const modifierGroups = sqliteTable("modifier_groups", {
  id: id(),
  branchId: text("branch_id")
    .notNull()
    .references(() => branches.id),
  name: text("name").notNull(),
  minSelect: integer("min_select").notNull().default(0),
  maxSelect: integer("max_select").notNull().default(1),
  required: integer("required", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
});

export const modifiers = sqliteTable("modifiers", {
  id: id(),
  groupId: text("group_id")
    .notNull()
    .references(() => modifierGroups.id),
  name: text("name").notNull(),
  priceDeltaCents: integer("price_delta_cents").notNull().default(0),
  kind: text("kind", { enum: ["addition", "removal"] }).notNull().default("addition"),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
});

export const productModifierGroups = sqliteTable(
  "product_modifier_groups",
  {
    productId: text("product_id")
      .notNull()
      .references(() => products.id),
    groupId: text("group_id")
      .notNull()
      .references(() => modifierGroups.id),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.productId, t.groupId] })],
);
