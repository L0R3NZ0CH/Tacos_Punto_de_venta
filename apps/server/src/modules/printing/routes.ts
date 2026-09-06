import { PrinterCreateSchema, PrinterUpdateSchema } from "@tacoos/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { logAudit } from "../../lib/audit.js";
import { unauthorized } from "../../lib/errors.js";
import * as printingService from "./service.js";

const IdParams = z.object({ id: z.string().uuid() });
const PreviewQuery = z.object({
  paperWidth: z.enum(["mm58", "mm80"]).default("mm80"),
  charsPerLine: z.coerce.number().int().positive().optional(),
});

/** Registrado bajo una instancia que ya exige sesión (§app.ts); aquí solo se agregan permisos extra. */
export async function printingRoutes(app: FastifyInstance): Promise<void> {
  app.get("/printers", { preHandler: app.requirePermission("system.printers") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const printers = await printingService.listPrinters(app.db, request.user.branchId);
    return reply.send({ printers });
  });

  app.get("/printers/preview", async (request, reply) => {
    const query = PreviewQuery.parse(request.query);
    const text = await printingService.previewTestPage(query.paperWidth, query.charsPerLine);
    return reply.send({ text });
  });

  app.post("/printers", { preHandler: app.requirePermission("system.printers") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const body = PrinterCreateSchema.parse(request.body);
    const printer = await printingService.createPrinter(app.db, request.user.branchId, body);
    await logAudit(app.db, { userId: request.user.sub, action: "printer_create", entity: "printer", entityId: printer.id, after: printer, ip: request.ip });
    return reply.status(201).send({ printer });
  });

  app.patch("/printers/:id", { preHandler: app.requirePermission("system.printers") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = IdParams.parse(request.params);
    const body = PrinterUpdateSchema.parse(request.body);
    const printer = await printingService.updatePrinter(app.db, id, body);
    await logAudit(app.db, { userId: request.user.sub, action: "printer_update", entity: "printer", entityId: id, after: body, ip: request.ip });
    return reply.send({ printer });
  });

  app.delete("/printers/:id", { preHandler: app.requirePermission("system.printers") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = IdParams.parse(request.params);
    await printingService.deletePrinter(app.db, id);
    await logAudit(app.db, { userId: request.user.sub, action: "printer_delete", entity: "printer", entityId: id, ip: request.ip });
    return reply.status(204).send();
  });

  app.post("/printers/:id/test", { preHandler: app.requirePermission("system.printers") }, async (request, reply) => {
    const { id } = IdParams.parse(request.params);
    const result = await printingService.testPrinter(app.db, id);
    return reply.send(result);
  });
}
