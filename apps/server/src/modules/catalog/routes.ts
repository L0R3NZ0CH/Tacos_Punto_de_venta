import { CategoryCreateSchema, CategoryUpdateSchema, ProductCreateSchema, ProductUpdateSchema } from "@tacoos/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { logAudit } from "../../lib/audit.js";
import { unauthorized } from "../../lib/errors.js";
import * as catalogService from "./service.js";

const IdParams = z.object({ id: z.string().uuid() });

/** Registrado bajo una instancia que ya exige sesión (§app.ts); aquí solo se agregan permisos extra. */
export async function catalogRoutes(app: FastifyInstance): Promise<void> {
  app.get("/categories", async (request, reply) => {
    if (!request.user) throw unauthorized();
    const includeInactive = Boolean(request.query && typeof request.query === "object" && "includeInactive" in request.query);
    const categories = await catalogService.listCategories(app.db, request.user.branchId, { includeInactive });
    return reply.send({ categories });
  });

  app.post("/categories", { preHandler: app.requirePermission("products.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const body = CategoryCreateSchema.parse(request.body);
    const category = await catalogService.createCategory(app.db, request.user.branchId, body);
    await logAudit(app.db, { userId: request.user.sub, action: "category_create", entity: "category", entityId: category.id, after: category, ip: request.ip });
    return reply.status(201).send({ category });
  });

  app.patch("/categories/:id", { preHandler: app.requirePermission("products.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = IdParams.parse(request.params);
    const body = CategoryUpdateSchema.parse(request.body);
    const category = await catalogService.updateCategory(app.db, id, body);
    await logAudit(app.db, { userId: request.user.sub, action: "category_update", entity: "category", entityId: id, after: body, ip: request.ip });
    return reply.send({ category });
  });

  app.get("/products", async (request, reply) => {
    if (!request.user) throw unauthorized();
    const includeInactive = Boolean(request.query && typeof request.query === "object" && "includeInactive" in request.query);
    const products = await catalogService.listProducts(app.db, request.user.branchId, { includeInactive });
    return reply.send({ products });
  });

  app.post("/products", { preHandler: app.requirePermission("products.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const body = ProductCreateSchema.parse(request.body);
    const product = await catalogService.createProduct(app.db, body);
    await logAudit(app.db, { userId: request.user.sub, action: "product_create", entity: "product", entityId: product.id, after: product, ip: request.ip });
    return reply.status(201).send({ product });
  });

  app.patch("/products/:id", { preHandler: app.requirePermission("products.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = IdParams.parse(request.params);
    const body = ProductUpdateSchema.parse(request.body);
    const product = await catalogService.updateProduct(app.db, id, request.user.sub, body);
    await logAudit(app.db, {
      userId: request.user.sub,
      action: "product_update",
      entity: "product",
      entityId: id,
      after: body,
      severity: body.priceCents !== undefined ? "warning" : "info",
      ip: request.ip,
    });
    return reply.send({ product });
  });
}
