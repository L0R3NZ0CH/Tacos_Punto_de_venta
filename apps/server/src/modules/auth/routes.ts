import { AuthorizeActionSchema, ChangePasswordSchema, LoginSchema, PinLoginSchema } from "@tacoos/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { logAudit } from "../../lib/audit.js";
import { unauthorized } from "../../lib/errors.js";
import { issueVoucher } from "../../lib/vouchers.js";
import * as authService from "./service.js";

const RefreshSchema = z.object({ refreshToken: z.string().min(1) });

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post("/auth/login", async (request, reply) => {
    const body = LoginSchema.parse(request.body);
    const session = await authService.login(app.db, body.username, body.password);
    await logAudit(app.db, { userId: session.user.id, action: "login", entity: "user", entityId: session.user.id, ip: request.ip });
    return reply.send(session);
  });

  app.post("/auth/pin", async (request, reply) => {
    const body = PinLoginSchema.parse(request.body);
    const session = await authService.pinLogin(app.db, body.username, body.pin);
    await logAudit(app.db, { userId: session.user.id, action: "login_pin", entity: "user", entityId: session.user.id, ip: request.ip });
    return reply.send(session);
  });

  app.post("/auth/refresh", async (request, reply) => {
    const body = RefreshSchema.parse(request.body);
    const session = await authService.refreshSession(app.db, body.refreshToken);
    return reply.send(session);
  });

  app.post("/auth/logout", async (request, reply) => {
    const body = RefreshSchema.parse(request.body);
    await authService.logout(app.db, body.refreshToken);
    return reply.status(204).send();
  });

  app.post("/auth/change-password", { preHandler: app.authenticate }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const body = ChangePasswordSchema.parse(request.body);
    await authService.changePassword(app.db, request.user.sub, body.currentPassword, body.newPassword);
    await logAudit(app.db, { userId: request.user.sub, action: "password_change", entity: "user", entityId: request.user.sub, ip: request.ip });
    return reply.status(204).send();
  });

  app.get("/auth/me", { preHandler: app.authenticate }, async (request, reply) => {
    return reply.send({ user: request.user });
  });

  app.post("/auth/authorize", { preHandler: app.authenticate }, async (request, reply) => {
    if (!request.user) throw unauthorized();
    const body = AuthorizeActionSchema.parse(request.body);
    const supervisor = await authService.authorizeAction(app.db, body.username, body.password, body.permissionKey);
    const { token, expiresAt } = issueVoucher({
      permissionKey: body.permissionKey,
      branchId: request.user.branchId,
      supervisorId: supervisor.id,
      supervisorName: supervisor.fullName,
    });
    await logAudit(app.db, {
      userId: supervisor.id,
      action: "authorization_granted",
      entity: "user",
      entityId: request.user.sub,
      after: { permissionKey: body.permissionKey },
      severity: "warning",
      ip: request.ip,
    });
    return reply.send({ authorizationToken: token, expiresAt, supervisorName: supervisor.fullName });
  });
}
