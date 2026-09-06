import type { FastifyInstance } from "fastify";
import { unauthorized } from "../../lib/errors.js";
import * as dashboardService from "./service.js";

/** Registrado bajo una instancia que ya exige sesión (§app.ts); aquí solo se agregan permisos extra. */
export async function dashboardRoutes(app: FastifyInstance): Promise<void> {
  app.get("/dashboard/summary", { preHandler: app.requirePermission("reports.view") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const summary = await dashboardService.getDashboardSummary(app.db, request.user.branchId);
    return reply.send({ summary });
  });
}
