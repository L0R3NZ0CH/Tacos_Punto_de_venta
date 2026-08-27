import { computeChange, computeOrderTotals, type DiscountInput, type OrderLineInput } from "@tacoos/core";
import { schema, type TacoDb } from "@tacoos/db";
import {
  generateId,
  type AddOrderItemInput,
  type CreateOrderInput,
  type OrderDiscountInput,
  type PayOrderInput,
} from "@tacoos/shared";
import { and, eq, isNull } from "drizzle-orm";
import { computeBusinessDay } from "../../lib/businessDay.js";
import { AppError, forbidden, notFound } from "../../lib/errors.js";

async function nextFolio(db: TacoDb, branchId: string): Promise<string> {
  const rows = await db.select({ folio: schema.orders.folio }).from(schema.orders).where(eq(schema.orders.branchId, branchId));
  let max = 0;
  for (const row of rows) {
    const match = row.folio.match(/(\d+)$/);
    if (match) max = Math.max(max, Number.parseInt(match[1]!, 10));
  }
  return `A-${String(max + 1).padStart(6, "0")}`;
}

async function getBranch(db: TacoDb, branchId: string) {
  const rows = await db.select().from(schema.branches).where(eq(schema.branches.id, branchId)).limit(1);
  const branch = rows[0];
  if (!branch) throw notFound("sucursal");
  return branch;
}

export async function createOrder(db: TacoDb, branchId: string, userId: string, input: CreateOrderInput) {
  const branch = await getBranch(db, branchId);
  const id = generateId();
  const folio = await nextFolio(db, branchId);
  const businessDay = computeBusinessDay(Date.now(), branch.timezone, branch.businessDayCutoffMin);

  await db.insert(schema.orders).values({
    id,
    branchId,
    folio,
    channel: input.channel,
    tableId: input.tableId,
    openedBy: userId,
    businessDay,
  });

  return getOrder(db, id);
}

export async function getOrder(db: TacoDb, orderId: string) {
  const rows = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId)).limit(1);
  const order = rows[0];
  if (!order) throw notFound("orden");

  const items = await db
    .select()
    .from(schema.orderItems)
    .where(and(eq(schema.orderItems.orderId, orderId), isNull(schema.orderItems.voidedBy)));

  const payments = await db.select().from(schema.payments).where(eq(schema.payments.orderId, orderId));

  return { ...order, items, payments };
}

export async function listOpenOrders(db: TacoDb, branchId: string) {
  return db.select().from(schema.orders).where(and(eq(schema.orders.branchId, branchId), eq(schema.orders.status, "pending")));
}

function requirePendingOrder(order: typeof schema.orders.$inferSelect) {
  if (order.status !== "pending") {
    throw new AppError(409, "ORDER_NOT_EDITABLE", "Esta orden ya no se puede modificar.");
  }
}

async function currentDiscount(db: TacoDb, orderId: string): Promise<DiscountInput | undefined> {
  const rows = await db
    .select()
    .from(schema.orderDiscounts)
    .where(and(eq(schema.orderDiscounts.orderId, orderId), isNull(schema.orderDiscounts.orderItemId)))
    .limit(1);
  const row = rows[0];
  if (!row) return undefined;
  return row.kind === "percentage" ? { kind: "percentage", basisPoints: row.value } : { kind: "fixed", amountCents: row.value };
}

async function recomputeTotals(db: TacoDb, orderId: string, discountOverride?: DiscountInput | null): Promise<void> {
  const items = await db
    .select()
    .from(schema.orderItems)
    .where(and(eq(schema.orderItems.orderId, orderId), isNull(schema.orderItems.voidedBy)));

  const lines: OrderLineInput[] = items.map((item) => ({
    unitPriceCents: item.unitPriceCents,
    qty: item.qty,
    taxRateBp: 1600,
    taxIncluded: true,
  }));

  const discount = discountOverride === null ? undefined : (discountOverride ?? (await currentDiscount(db, orderId)));
  const totals = computeOrderTotals(lines, discount);

  const orderRows = await db.select({ rev: schema.orders.rev }).from(schema.orders).where(eq(schema.orders.id, orderId)).limit(1);
  const currentRev = orderRows[0]?.rev ?? 1;

  await db
    .update(schema.orders)
    .set({
      subtotalCents: totals.subtotalCents,
      discountCents: totals.discountCents,
      taxCents: totals.taxCents,
      totalCents: totals.totalCents,
      rev: currentRev + 1,
    })
    .where(eq(schema.orders.id, orderId));

  for (const [index, item] of items.entries()) {
    await db
      .update(schema.orderItems)
      .set({ discountCents: totals.lineDiscounts[index] ?? 0, lineTotalCents: item.unitPriceCents * item.qty })
      .where(eq(schema.orderItems.id, item.id));
  }
}

export async function addOrderItem(db: TacoDb, orderId: string, userId: string, input: AddOrderItemInput) {
  const order = await getOrder(db, orderId);
  requirePendingOrder(order);

  const productRows = await db.select().from(schema.products).where(eq(schema.products.id, input.productId)).limit(1);
  const product = productRows[0];
  if (!product || !product.active) throw notFound("producto");
  if (!product.available) throw new AppError(400, "PRODUCT_UNAVAILABLE", `${product.name} no está disponible en este momento.`);

  // Tocar el mismo producto varias veces suma a la misma línea ("Pastor x3"),
  // no crea renglones repetidos — solo cuando no lleva nota ni extras propios.
  if (!input.note) {
    const existingRows = await db
      .select()
      .from(schema.orderItems)
      .where(and(eq(schema.orderItems.orderId, orderId), eq(schema.orderItems.productId, product.id), isNull(schema.orderItems.voidedBy), isNull(schema.orderItems.note)));
    const existing = existingRows[0];
    if (existing) {
      const qty = existing.qty + input.qty;
      await db
        .update(schema.orderItems)
        .set({ qty, lineTotalCents: existing.unitPriceCents * qty })
        .where(eq(schema.orderItems.id, existing.id));
      await recomputeTotals(db, orderId);
      return getOrder(db, orderId);
    }
  }

  const lineTotalCents = product.priceCents * input.qty;

  await db.insert(schema.orderItems).values({
    id: generateId(),
    orderId,
    productId: product.id,
    nameSnapshot: product.name,
    qty: input.qty,
    unitPriceCents: product.priceCents,
    unitCostSnapshot: product.costCents,
    lineTotalCents,
    note: input.note,
    createdBy: userId,
  });

  await recomputeTotals(db, orderId);
  return getOrder(db, orderId);
}

export async function updateOrderItem(db: TacoDb, orderId: string, itemId: string, input: { qty?: number; note?: string }) {
  const order = await getOrder(db, orderId);
  requirePendingOrder(order);

  const rows = await db.select().from(schema.orderItems).where(eq(schema.orderItems.id, itemId)).limit(1);
  const item = rows[0];
  if (!item || item.orderId !== orderId) throw notFound("partida de la orden");

  const qty = input.qty ?? item.qty;
  await db
    .update(schema.orderItems)
    .set({ qty, note: input.note ?? item.note, lineTotalCents: item.unitPriceCents * qty })
    .where(eq(schema.orderItems.id, itemId));

  await recomputeTotals(db, orderId);
  return getOrder(db, orderId);
}

export async function removeOrderItem(db: TacoDb, orderId: string, itemId: string, userId: string) {
  const order = await getOrder(db, orderId);
  requirePendingOrder(order);

  await db
    .update(schema.orderItems)
    .set({ voidedBy: userId, voidReason: "Eliminado antes de cobrar" })
    .where(and(eq(schema.orderItems.id, itemId), eq(schema.orderItems.orderId, orderId)));

  await recomputeTotals(db, orderId);
  return getOrder(db, orderId);
}

export async function applyDiscount(db: TacoDb, orderId: string, userId: string, input: OrderDiscountInput) {
  const order = await getOrder(db, orderId);
  requirePendingOrder(order);

  const discount: DiscountInput =
    input.kind === "percentage" ? { kind: "percentage", basisPoints: Math.round(input.value * 100) } : { kind: "fixed", amountCents: Math.round(input.value * 100) };

  await db.delete(schema.orderDiscounts).where(and(eq(schema.orderDiscounts.orderId, orderId), isNull(schema.orderDiscounts.orderItemId)));
  await db.insert(schema.orderDiscounts).values({
    id: generateId(),
    orderId,
    kind: input.kind,
    value: discount.kind === "percentage" ? discount.basisPoints : discount.amountCents,
    amountCents: 0,
    reason: input.reason,
    authorizedBy: userId,
  });

  await recomputeTotals(db, orderId, discount);
  return getOrder(db, orderId);
}

export async function payOrder(db: TacoDb, orderId: string, userId: string, input: PayOrderInput) {
  const order = await getOrder(db, orderId);
  requirePendingOrder(order);
  if (order.items.length === 0) throw new AppError(400, "EMPTY_ORDER", "Agrega al menos un producto antes de cobrar.");

  const paymentsTotal = input.payments.reduce((sum, p) => sum + p.amountCents, 0);
  if (paymentsTotal !== order.totalCents) {
    throw new AppError(400, "PAYMENT_MISMATCH", "El total de los pagos no coincide con el total de la orden.");
  }

  for (const payment of input.payments) {
    const changeCents = payment.method === "cash" && payment.tenderedCents !== undefined ? computeChange(payment.amountCents, payment.tenderedCents) : undefined;
    await db.insert(schema.payments).values({
      id: generateId(),
      orderId,
      method: payment.method,
      amountCents: payment.amountCents,
      tenderedCents: payment.tenderedCents,
      changeCents,
      reference: payment.reference,
      cardLast4: payment.cardLast4,
      userId,
    });
  }

  await db.update(schema.orders).set({ status: "paid", closedBy: userId }).where(eq(schema.orders.id, orderId));

  return getOrder(db, orderId);
}

export async function cancelOrder(
  db: TacoDb,
  orderId: string,
  userId: string,
  reason: string,
  hasCancelPermission: boolean,
) {
  const order = await getOrder(db, orderId);
  if (order.status === "cancelled") throw new AppError(409, "ALREADY_CANCELLED", "Esta orden ya está cancelada.");
  if (order.status === "paid" && !hasCancelPermission) throw forbidden();

  await db
    .update(schema.orders)
    .set({ status: "cancelled", cancelReason: reason, cancelAuthorizedBy: userId })
    .where(eq(schema.orders.id, orderId));

  return getOrder(db, orderId);
}
