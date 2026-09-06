import type { FastifyReply, FastifyRequest } from "fastify";
import { forbidden, unauthorized } from "../lib/errors.js";
import { verifyVoucher } from "../lib/vouchers.js";

/**
 * Igual que requirePermission, pero si el usuario no tiene el permiso
 * directo acepta un `authorizationToken` en el cuerpo de la petición (§00 —
 * flujo de autorización supervisora). Deja `request.supervisor` para que la
 * ruta registre en auditoría quién autorizó.
 */
export function requirePermissionOrVoucher(permissionKey: string) {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.user) throw unauthorized();
    if (request.user.permissions.includes(permissionKey)) return;

    const body = request.body as { authorizationToken?: unknown } | undefined;
    const token = typeof body?.authorizationToken === "string" ? body.authorizationToken : undefined;
    if (!token) throw forbidden();

    const voucher = verifyVoucher(token, permissionKey, request.user.branchId, request.server.voucherStore);
    request.supervisor = { id: voucher.supervisorId, fullName: voucher.supervisorName };
  };
}
