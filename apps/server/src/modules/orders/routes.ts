import {
  AddOrderItemSchema,
  CancelOrderSchema,
  CreateOrderSchema,
  OrderDiscountSchema,
  PayOrderSchema,
  UpdateOrderItemSchema,
} from "@tacoos/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { logAudit } from "../../lib/audit.js";
import { unauthorized } from "../../lib/errors.js";
import * as orderService from "./service.js";

const OrderIdParams = z.object({ id: z.string().uuid() });
const OrderItemParams = z.object({ id: z.string().uuid(), itemId: z.string().uuid() });

/** Registrado bajo una instancia que ya exige sesión (§app.ts); aquí solo se agregan permisos extra. */
export async function orderRoutes(app: FastifyInstance): Promise<void> {
  app.get("/orders", async (request, reply) => {
    if (!request.user) throw unauthorized();
    const orders = await orderService.listOpenOrders(app.db, request.user.branchId);
    return reply.send({ orders });
  });

  app.get("/orders/:id", async (request, reply) => {
    const { id } = OrderIdParams.parse(request.params);
    const order = await orderService.getOrder(app.db, id);
    return reply.send({ order });
  });

  app.post("/orders", { preHandler: app.requirePermission("orders.create") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const body = CreateOrderSchema.parse(request.body ?? {});
    const order = await orderService.createOrder(app.db, request.user.branchId, request.user.sub, body);
    return reply.status(201).send({ order });
  });

  app.post("/orders/:id/items", { preHandler: app.requirePermission("orders.create") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = OrderIdParams.parse(request.params);
    const body = AddOrderItemSchema.parse(request.body);
    const order = await orderService.addOrderItem(app.db, id, request.user.sub, body);
    return reply.send({ order });
  });

  app.patch("/orders/:id/items/:itemId", { preHandler: app.requirePermission("orders.create") }, async (request, reply) => {
    const { id, itemId } = OrderItemParams.parse(request.params);
    const body = UpdateOrderItemSchema.parse(request.body);
    const order = await orderService.updateOrderItem(app.db, id, itemId, body);
    return reply.send({ order });
  });

  app.delete("/orders/:id/items/:itemId", { preHandler: app.requirePermission("orders.create") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id, itemId } = OrderItemParams.parse(request.params);
    const order = await orderService.removeOrderItem(app.db, id, itemId, request.user.sub);
    return reply.send({ order });
  });

  app.post("/orders/:id/discounts", { preHandler: app.requirePermission("sales.discount") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = OrderIdParams.parse(request.params);
    const body = OrderDiscountSchema.parse(request.body);
    const order = await orderService.applyDiscount(app.db, id, request.user.sub, body);
    await logAudit(app.db, { userId: request.user.sub, action: "order_discount", entity: "order", entityId: id, after: body, severity: "warning", ip: request.ip });
    return reply.send({ order });
  });

  app.post("/orders/:id/payments", { preHandler: app.requirePermission("orders.pay") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = OrderIdParams.parse(request.params);
    const body = PayOrderSchema.parse(request.body);
    const order = await orderService.payOrder(app.db, id, request.user.sub, body);
    await logAudit(app.db, { userId: request.user.sub, action: "order_paid", entity: "order", entityId: id, after: { totalCents: order.totalCents }, ip: request.ip });
    return reply.send({ order });
  });

  app.post("/orders/:id/cancel", { preHandler: app.requirePermission("orders.create") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = OrderIdParams.parse(request.params);
    const body = CancelOrderSchema.parse(request.body);
    const hasCancelPermission = request.user.permissions.includes("orders.cancel");
    const order = await orderService.cancelOrder(app.db, id, request.user.sub, body.reason, hasCancelPermission);
    await logAudit(app.db, { userId: request.user.sub, action: "order_cancel", entity: "order", entityId: id, after: body, severity: "critical", ip: request.ip });
    return reply.send({ order });
  });
}
