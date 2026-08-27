import type { FastifyReply, FastifyRequest } from "fastify";
import { forbidden, unauthorized } from "../lib/errors.js";

export function requirePermission(permissionKey: string) {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.user) throw unauthorized();
    if (!request.user.permissions.includes(permissionKey)) {
      throw forbidden();
    }
  };
}
