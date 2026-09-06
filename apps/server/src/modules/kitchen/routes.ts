import { KitchenItemUpdateSchema } from "@tacoos/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { unauthorized } from "../../lib/errors.js";
import * as kitchenService from "./service.js";

const IdParams = z.object({ id: z.string().uuid() });

/** Registrado bajo una instancia que ya exige sesión (§app.ts); aquí solo se agregan permisos extra. */
export async function kitchenRoutes(app: FastifyInstance): Promise<void> {
  app.get("/kitchen/orders", { preHandler: app.requirePermission("kitchen.view") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const orders = await kitchenService.listKitchenQueue(app.db, request.user.branchId);
    return reply.send({ orders });
  });

  app.patch("/kitchen/items/:id", { preHandler: app.requirePermission("kitchen.view") }, async (request, reply) => {
    const { id } = IdParams.parse(request.params);
    const body = KitchenItemUpdateSchema.parse(request.body);
    const item = await kitchenService.updateKitchenItemStatus(app.db, id, body);
    return reply.send({ item });
  });
}
