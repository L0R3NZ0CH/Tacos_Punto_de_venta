import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { applyMigrations, createDb, seedDatabase } from "@tacoos/db";
import Fastify, { type FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { config } from "./config.js";
import { AppError } from "./lib/errors.js";
import { authenticate } from "./middleware/authenticate.js";
import { requirePermission } from "./middleware/requirePermission.js";
import { requirePermissionOrVoucher } from "./middleware/requirePermissionOrVoucher.js";
import { authRoutes } from "./modules/auth/routes.js";
import { catalogRoutes } from "./modules/catalog/routes.js";
import { dashboardRoutes } from "./modules/dashboard/routes.js";
import { healthRoutes } from "./modules/health/routes.js";
import { kitchenRoutes } from "./modules/kitchen/routes.js";
import { orderRoutes } from "./modules/orders/routes.js";
import { printingRoutes } from "./modules/printing/routes.js";
import { tablesRoutes } from "./modules/tables/routes.js";
import { usersRoutes } from "./modules/users/routes.js";
import "./types/fastify.js";

export interface BuildAppOptions {
  dbPath?: string;
  /** Migra y siembra datos de ejemplo si la base está vacía. Por defecto activado: así el .exe funciona sin abrir una terminal. */
  autoSetup?: boolean;
  /**
   * Ruta a la carpeta de migraciones. Necesaria cuando este código corre
   * empaquetado (Electron): la ruta por defecto se calcula relativa al
   * archivo fuente y deja de existir una vez que todo queda en un solo
   * bundle.
   */
  migrationsFolder?: string;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

  const { db, sqlite } = createDb(options.dbPath ?? config.dbPath);
  if (options.autoSetup ?? true) {
    await applyMigrations(db, sqlite, options.migrationsFolder);
    await seedDatabase(db);
  }
  app.decorate("db", db);
  app.decorate("sqlite", sqlite);
  app.decorate("authenticate", authenticate);
  app.decorate("requirePermission", requirePermission);
  app.decorate("requirePermissionOrVoucher", requirePermissionOrVoucher);
  app.decorate("voucherStore", new Set<string>());

  app.addHook("onClose", async () => {
    sqlite.close();
  });

  await app.register(helmet);
  await app.register(cors, { origin: config.corsOrigin === "*" ? true : config.corsOrigin.split(",") });
  await app.register(rateLimit, {
    global: false,
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: { code: error.code, message: error.message, details: error.details },
      });
    }
    if (error instanceof ZodError) {
      const first = error.errors[0];
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: first?.message ?? "Los datos enviados no son válidos.",
          details: { issues: error.errors },
        },
      });
    }
    request.log.error(error);
    return reply.status(500).send({
      error: { code: "INTERNAL_ERROR", message: "Ocurrió un error inesperado. Intenta de nuevo." },
    });
  });

  await app.register(async (instance) => {
    await instance.register(rateLimit, { max: 10, timeWindow: "1 minute" });
    await instance.register(authRoutes);
  });

  await app.register(async (instance) => {
    instance.addHook("preHandler", app.authenticate);
    await instance.register(catalogRoutes);
    await instance.register(orderRoutes);
    await instance.register(printingRoutes);
    await instance.register(usersRoutes);
    await instance.register(dashboardRoutes);
    await instance.register(tablesRoutes);
    await instance.register(kitchenRoutes);
  });

  await app.register(healthRoutes);

  return app;
}
