import { generateId } from "@tacoos/shared";
import { integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
import { branches, users } from "./identity.js";
import { modifiers, products } from "./catalog.js";

const id = () => text("id").primaryKey().$defaultFn(generateId);

export const KITCHEN_STATUS = ["new", "preparing", "ready", "delivered"] as const;
export type KitchenStatus = (typeof KITCHEN_STATUS)[number];

export const tables = sqliteTable("tables", {
  id: id(),
  branchId: text("branch_id")
    .notNull()
    .references(() => branches.id),
  name: text("name").notNull(),
  zone: text("zone"),
  seats: integer("seats"),
  status: text("status", { enum: ["libre", "ocupada", "reservada", "por_pagar"] })
    .notNull()
    .default("libre"),
  currentOrderId: text("current_order_id"),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
  updatedAt: integer("updated_at").notNull().$defaultFn(Date.now).$onUpdateFn(Date.now),
});

export const orders = sqliteTable(
  "orders",
  {
    id: id(),
    branchId: text("branch_id")
      .notNull()
      .references(() => branches.id),
    folio: text("folio").notNull(),
    channel: text("channel", { enum: ["pos", "mobile", "delivery"] }).notNull().default("pos"),
    tableId: text("table_id").references(() => tables.id),
    parentOrderId: text("parent_order_id"),
    status: text("status", { enum: ["pending", "paid", "cancelled", "refunded"] })
      .notNull()
      .default("pending"),
    kitchenStatus: text("kitchen_status", { enum: KITCHEN_STATUS }).default("new"),
    subtotalCents: integer("subtotal_cents").notNull().default(0),
    discountCents: integer("discount_cents").notNull().default(0),
    taxCents: integer("tax_cents").notNull().default(0),
    tipCents: integer("tip_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    openedBy: text("opened_by")
      .notNull()
      .references(() => users.id),
    closedBy: text("closed_by").references(() => users.id),
    cashSessionId: text("cash_session_id"),
    /** Fecha de negocio (YYYY-MM-DD) según el corte configurado, no la fecha natural. */
    businessDay: text("business_day").notNull(),
    cancelReason: text("cancel_reason"),
    cancelAuthorizedBy: text("cancel_authorized_by").references(() => users.id),
    rev: integer("rev").notNull().default(1),
    createdAt: integer("created_at").notNull().$defaultFn(Date.now),
    updatedAt: integer("updated_at").notNull().$defaultFn(Date.now).$onUpdateFn(Date.now),
  },
  (t) => [unique().on(t.branchId, t.folio)],
);

export const orderItems = sqliteTable("order_items", {
  id: id(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id),
  productId: text("product_id")
    .notNull()
    .references(() => products.id),
  nameSnapshot: text("name_snapshot").notNull(),
  qty: integer("qty").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  unitCostSnapshot: integer("unit_cost_snapshot").notNull().default(0),
  discountCents: integer("discount_cents").notNull().default(0),
  taxCents: integer("tax_cents").notNull().default(0),
  lineTotalCents: integer("line_total_cents").notNull(),
  note: text("note"),
  kitchenStatus: text("kitchen_status", { enum: KITCHEN_STATUS }).notNull().default("new"),
  sentAt: integer("sent_at"),
  createdBy: text("created_by")
    .notNull()
    .references(() => users.id),
  voidedBy: text("voided_by").references(() => users.id),
  voidReason: text("void_reason"),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
  updatedAt: integer("updated_at").notNull().$defaultFn(Date.now).$onUpdateFn(Date.now),
});

export const orderItemModifiers = sqliteTable("order_item_modifiers", {
  id: id(),
  orderItemId: text("order_item_id")
    .notNull()
    .references(() => orderItems.id),
  modifierId: text("modifier_id")
    .notNull()
    .references(() => modifiers.id),
  nameSnapshot: text("name_snapshot").notNull(),
  priceDeltaCents: integer("price_delta_cents").notNull(),
  qty: integer("qty").notNull().default(1),
});

export const orderDiscounts = sqliteTable("order_discounts", {
  id: id(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id),
  orderItemId: text("order_item_id").references(() => orderItems.id),
  kind: text("kind", { enum: ["percentage", "fixed"] }).notNull(),
  value: integer("value").notNull(),
  amountCents: integer("amount_cents").notNull(),
  reason: text("reason").notNull(),
  authorizedBy: text("authorized_by").references(() => users.id),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
});

export const payments = sqliteTable("payments", {
  id: id(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id),
  method: text("method", { enum: ["cash", "card", "transfer", "other"] }).notNull(),
  amountCents: integer("amount_cents").notNull(),
  tenderedCents: integer("tendered_cents"),
  changeCents: integer("change_cents"),
  reference: text("reference"),
  cardBrand: text("card_brand"),
  cardLast4: text("card_last4"),
  terminalRef: text("terminal_ref"),
  status: text("status", { enum: ["completed", "voided"] }).notNull().default("completed"),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  cashSessionId: text("cash_session_id"),
  createdAt: integer("created_at").notNull().$defaultFn(Date.now),
});

export const DELIVERY_STATUS = ["recibido", "preparando", "en_camino", "entregado", "cancelado"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUS)[number];

/**
 * Solo existe cuando orders.channel = 'delivery' (uno por orden, igual que
 * customer_tax_profiles cuelga de customers). Vive junto a `tables` porque
 * resuelve el mismo problema — "¿a dónde va esta orden?" — para el caso en
 * que el cliente no viene al local.
 */
export const deliveryOrders = sqliteTable("delivery_orders", {
  id: id(),
  orderId: text("order_id")
    .notNull()
    .unique()
    .references(() => orders.id),
  phone: text("phone").notNull(),
  address: text("address").notNull(),
  /** Descripción del domicilio para encontrarlo: "casa azul, portón negro". */
  addressReference: text("address_reference"),
  notes: text("notes"),
  status: text("status", { enum: DELIVERY_STATUS }).notNull().default("recibido"),
  deliveredBy: text("delivered_by").references(() => users.id),
  requestedAt: integer("requested_at").notNull().$defaultFn(Date.now),
  dispatchedAt: integer("dispatched_at"),
  deliveredAt: integer("delivered_at"),
});
