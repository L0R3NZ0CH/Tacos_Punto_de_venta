import { TableCreateSchema, TableUpdateSchema } from "@tacoos/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { logAudit } from "../../lib/audit.js";
import { unauthorized } from "../../lib/errors.js";
import * as tablesService from "./service.js";

const IdParams = z.object({ id: z.string().uuid() });

/**
 * Registrado bajo una instancia que ya exige sesión (§app.ts). Ver una mesa
 * no requiere `tables.manage` — cualquiera que pueda vender necesita el
 * mapa; solo crear o renombrar mesas (cambiar el layout del local) sí.
 */
export async function tablesRoutes(app: FastifyInstance): Promise<void> {
  app.get("/tables", async (request, reply) => {
    if (!request.user) throw unauthorized();
    const tables = await tablesService.listTables(app.db, request.user.branchId);
    return reply.send({ tables });
  });

  app.post("/tables", { preHandler: app.requirePermission("tables.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const body = TableCreateSchema.parse(request.body);
    const table = await tablesService.createTable(app.db, request.user.branchId, body);
    await logAudit(app.db, { userId: request.user.sub, action: "table_create", entity: "table", entityId: table.id, after: table, ip: request.ip });
    return reply.status(201).send({ table });
  });

  app.patch("/tables/:id", { preHandler: app.requirePermission("tables.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = IdParams.parse(request.params);
    const body = TableUpdateSchema.parse(request.body);
    const table = await tablesService.updateTable(app.db, id, body);
    await logAudit(app.db, { userId: request.user.sub, action: "table_update", entity: "table", entityId: id, after: body, ip: request.ip });
    return reply.send({ table });
  });
}
