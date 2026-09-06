import { schema, type TacoDb } from "@tacoos/db";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { computeBusinessDay } from "../../lib/businessDay.js";
import { notFound } from "../../lib/errors.js";

export interface DashboardSummary {
  businessDay: string;
  salesCents: number;
  orderCount: number;
  averageTicketCents: number;
  topProduct: { name: string; qty: number } | null;
}

/**
 * Panel básico de Fase 1 (§13): ventas del día, órdenes, ticket promedio y
 * más vendido — todo sobre el día de negocio de la sucursal, no la fecha
 * natural (§Q3). El panel completo con filtros y comparativos es Fase 3.
 */
export async function getDashboardSummary(db: TacoDb, branchId: string): Promise<DashboardSummary> {
  const branchRows = await db.select().from(schema.branches).where(eq(schema.branches.id, branchId)).limit(1);
  const branch = branchRows[0];
  if (!branch) throw notFound("sucursal");

  const businessDay = computeBusinessDay(Date.now(), branch.timezone, branch.businessDayCutoffMin);

  const orders = await db
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.branchId, branchId), eq(schema.orders.businessDay, businessDay), eq(schema.orders.status, "paid")));

  const orderCount = orders.length;
  const salesCents = orders.reduce((sum, order) => sum + order.totalCents, 0);
  const averageTicketCents = orderCount > 0 ? Math.round(salesCents / orderCount) : 0;

  let topProduct: { name: string; qty: number } | null = null;
  if (orderCount > 0) {
    const items = await db
      .select()
      .from(schema.orderItems)
      .where(and(inArray(schema.orderItems.orderId, orders.map((o) => o.id)), isNull(schema.orderItems.voidedBy)));

    const totals = new Map<string, { name: string; qty: number }>();
    for (const item of items) {
      const entry = totals.get(item.productId) ?? { name: item.nameSnapshot, qty: 0 };
      entry.qty += item.qty;
      totals.set(item.productId, entry);
    }
    for (const entry of totals.values()) {
      if (!topProduct || entry.qty > topProduct.qty) topProduct = entry;
    }
  }

  return { businessDay, salesCents, orderCount, averageTicketCents, topProduct };
}
