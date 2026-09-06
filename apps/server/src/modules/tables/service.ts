import { generateId } from "@tacoos/shared";
import { schema, type TacoDb } from "@tacoos/db";
import type { TableCreateInput, TableUpdateInput } from "@tacoos/shared";
import { eq, inArray } from "drizzle-orm";
import { AppError, notFound } from "../../lib/errors.js";

export async function listTables(db: TacoDb, branchId: string) {
  const tables = await db.select().from(schema.tables).where(eq(schema.tables.branchId, branchId));
  const orderIds = tables.map((t) => t.currentOrderId).filter((id): id is string => Boolean(id));
  const orders = orderIds.length > 0 ? await db.select().from(schema.orders).where(inArray(schema.orders.id, orderIds)) : [];
  const ordersById = new Map(orders.map((o) => [o.id, o]));

  return tables.map((table) => {
    const order = table.currentOrderId ? ordersById.get(table.currentOrderId) : undefined;
    return {
      ...table,
      currentOrder: order ? { id: order.id, folio: order.folio, totalCents: order.totalCents, status: order.status } : null,
    };
  });
}

async function getTable(db: TacoDb, id: string) {
  const rows = await db.select().from(schema.tables).where(eq(schema.tables.id, id)).limit(1);
  const table = rows[0];
  if (!table) throw notFound("mesa");
  return table;
}

export async function createTable(db: TacoDb, branchId: string, input: TableCreateInput) {
  const id = generateId();
  await db.insert(schema.tables).values({ id, branchId, name: input.name, zone: input.zone, seats: input.seats });
  return getTable(db, id);
}

export async function updateTable(db: TacoDb, id: string, input: TableUpdateInput) {
  const existing = await getTable(db, id);
  // Forzar "libre" también limpia el enlace a la orden: red de seguridad para una mesa que se quedó atorada.
  const forceRelease = input.status === "libre";

  await db
    .update(schema.tables)
    .set({
      name: input.name ?? existing.name,
      zone: input.zone ?? existing.zone,
      seats: input.seats ?? existing.seats,
      status: input.status ?? existing.status,
      currentOrderId: forceRelease ? null : existing.currentOrderId,
    })
    .where(eq(schema.tables.id, id));

  return getTable(db, id);
}

export async function assertTableFree(db: TacoDb, branchId: string, tableId: string): Promise<void> {
  const table = await getTable(db, tableId);
  if (table.branchId !== branchId) throw notFound("mesa");
  if (table.currentOrderId) throw new AppError(409, "TABLE_OCCUPIED", "Esta mesa ya tiene una orden abierta.");
}

export async function occupyTable(db: TacoDb, tableId: string, orderId: string): Promise<void> {
  await db.update(schema.tables).set({ status: "ocupada", currentOrderId: orderId }).where(eq(schema.tables.id, tableId));
}

/** No-op si la mesa ya se liberó o se reasignó a otra orden entretanto — nunca pisa un estado más nuevo. */
export async function releaseTableForOrder(db: TacoDb, tableId: string, orderId: string): Promise<void> {
  const table = await getTable(db, tableId);
  if (table.currentOrderId !== orderId) return;
  await db.update(schema.tables).set({ status: "libre", currentOrderId: null }).where(eq(schema.tables.id, tableId));
}
