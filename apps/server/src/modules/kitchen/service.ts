import { schema, type TacoDb } from "@tacoos/db";
import type { KitchenItemUpdateInput } from "@tacoos/shared";
import { and, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { notFound } from "../../lib/errors.js";

export interface KitchenQueueItem {
  id: string;
  nameSnapshot: string;
  qty: number;
  note: string | null;
  kitchenStatus: string;
  sentAt: number;
}

export interface KitchenQueueOrder {
  orderId: string;
  folio: string;
  contextLabel: string | null;
  items: KitchenQueueItem[];
}

/**
 * Cola del KDS (§05/§07): partidas ya enviadas a cocina (`sentAt` puesto por
 * "Enviar a cocina") que todavía no se entregaron al mesero/mostrador.
 * Órdenes sin partidas visibles no aparecen — construir el carrito no debe
 * ensuciar la pantalla de cocina hasta que de verdad se envía.
 */
export async function listKitchenQueue(db: TacoDb, branchId: string): Promise<KitchenQueueOrder[]> {
  const orders = await db.select().from(schema.orders).where(and(eq(schema.orders.branchId, branchId), eq(schema.orders.status, "pending")));
  if (orders.length === 0) return [];

  const orderIds = orders.map((o) => o.id);
  const items = await db
    .select()
    .from(schema.orderItems)
    .where(
      and(
        inArray(schema.orderItems.orderId, orderIds),
        isNull(schema.orderItems.voidedBy),
        isNotNull(schema.orderItems.sentAt),
        ne(schema.orderItems.kitchenStatus, "delivered"),
      ),
    );
  if (items.length === 0) return [];

  const tableIds = orders.map((o) => o.tableId).filter((id): id is string => Boolean(id));
  const tables = tableIds.length > 0 ? await db.select().from(schema.tables).where(inArray(schema.tables.id, tableIds)) : [];
  const tableNameById = new Map(tables.map((t) => [t.id, t.name]));

  const itemsByOrder = new Map<string, KitchenQueueItem[]>();
  for (const item of items) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push({
      id: item.id,
      nameSnapshot: item.nameSnapshot,
      qty: item.qty,
      note: item.note,
      kitchenStatus: item.kitchenStatus ?? "new",
      sentAt: item.sentAt!,
    });
    itemsByOrder.set(item.orderId, list);
  }

  return orders
    .filter((order) => itemsByOrder.has(order.id))
    .map((order) => {
      const orderItems = itemsByOrder.get(order.id)!.sort((a, b) => a.sentAt - b.sentAt);
      return {
        orderId: order.id,
        folio: order.folio,
        contextLabel: order.tableId ? `Mesa ${tableNameById.get(order.tableId) ?? "?"}` : order.channel === "delivery" ? "Domicilio" : null,
        items: orderItems,
      };
    })
    .sort((a, b) => a.items[0]!.sentAt - b.items[0]!.sentAt);
}

export async function updateKitchenItemStatus(db: TacoDb, itemId: string, input: KitchenItemUpdateInput) {
  const rows = await db.select({ id: schema.orderItems.id }).from(schema.orderItems).where(eq(schema.orderItems.id, itemId)).limit(1);
  if (rows.length === 0) throw notFound("partida de la orden");

  await db.update(schema.orderItems).set({ kitchenStatus: input.status }).where(eq(schema.orderItems.id, itemId));
  return { id: itemId, kitchenStatus: input.status };
}
