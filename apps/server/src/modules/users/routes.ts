import { ResetPasswordSchema, RoleCreateSchema, RolePermissionsSchema, UserCreateSchema, UserUpdateSchema } from "@tacoos/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { logAudit } from "../../lib/audit.js";
import { AppError, unauthorized } from "../../lib/errors.js";
import * as usersService from "./service.js";

const IdParams = z.object({ id: z.string().uuid() });

/** Registrado bajo una instancia que ya exige sesión (§app.ts); aquí solo se agregan permisos extra. */
export async function usersRoutes(app: FastifyInstance): Promise<void> {
  app.get("/users", { preHandler: app.requirePermission("users.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const users = await usersService.listUsers(app.db, request.user.orgId);
    return reply.send({ users });
  });

  app.get("/users/directory", async (request, reply) => {
    if (!request.user) throw unauthorized();
    const users = await usersService.listActiveUserNames(app.db, request.user.orgId);
    return reply.send({ users });
  });

  app.post("/users", { preHandler: app.requirePermission("users.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const body = UserCreateSchema.parse(request.body);
    const user = await usersService.createUser(app.db, request.user.orgId, body);
    await logAudit(app.db, {
      userId: request.user.sub,
      action: "user_create",
      entity: "user",
      entityId: user.id,
      after: { username: user.username, roleId: user.roleId },
      severity: "warning",
      ip: request.ip,
    });
    return reply.status(201).send({ user });
  });

  app.patch("/users/:id", { preHandler: app.requirePermission("users.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = IdParams.parse(request.params);
    const body = UserUpdateSchema.parse(request.body);
    if (id === request.user.sub && body.active === false) {
      throw new AppError(400, "CANNOT_DEACTIVATE_SELF", "No puedes desactivar tu propia cuenta.");
    }
    const user = await usersService.updateUser(app.db, request.user.orgId, id, body);
    await logAudit(app.db, {
      userId: request.user.sub,
      action: "user_update",
      entity: "user",
      entityId: id,
      after: body,
      severity: body.active === false ? "warning" : "info",
      ip: request.ip,
    });
    return reply.send({ user });
  });

  app.post("/users/:id/reset-password", { preHandler: app.requirePermission("users.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = IdParams.parse(request.params);
    const body = ResetPasswordSchema.parse(request.body);
    await usersService.resetPassword(app.db, id, body);
    await logAudit(app.db, { userId: request.user.sub, action: "user_reset_password", entity: "user", entityId: id, severity: "warning", ip: request.ip });
    return reply.status(204).send();
  });

  app.get("/roles", { preHandler: app.requirePermission("users.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const roles = await usersService.listRoles(app.db, request.user.orgId);
    return reply.send({ roles });
  });

  app.post("/roles", { preHandler: app.requirePermission("users.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const body = RoleCreateSchema.parse(request.body);
    const role = await usersService.createRole(app.db, request.user.orgId, body);
    await logAudit(app.db, { userId: request.user.sub, action: "role_create", entity: "role", entityId: role.id, after: role, ip: request.ip });
    return reply.status(201).send({ role });
  });

  app.patch("/roles/:id/permissions", { preHandler: app.requirePermission("users.manage") }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const { id } = IdParams.parse(request.params);
    const body = RolePermissionsSchema.parse(request.body);
    const role = await usersService.setRolePermissions(app.db, id, body.permissionKeys);
    await logAudit(app.db, {
      userId: request.user.sub,
      action: "role_permissions_update",
      entity: "role",
      entityId: id,
      after: body,
      severity: "warning",
      ip: request.ip,
    });
    return reply.send({ role });
  });

  app.get("/permissions", { preHandler: app.requirePermission("users.manage") }, async (request, reply) => {
    const permissions = await usersService.listPermissions(app.db);
    return reply.send({ permissions });
  });
}
