import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { AppError, forbidden } from "./errors.js";

/**
 * Vale de autorización supervisora (§00/§12): el cajero intenta una acción
 * para la que no tiene permiso, el sistema pide usuario+contraseña de
 * alguien que sí lo tenga (POST /auth/authorize) y ese vale de un solo uso
 * habilita la acción sin cerrar la sesión del cajero. Ambos quedan en
 * auditoría.
 */
export interface VoucherPayload {
  typ: "supervisor_voucher";
  permissionKey: string;
  branchId: string;
  supervisorId: string;
  supervisorName: string;
  jti: string;
}

const VOUCHER_TTL_SEC = 120;

export function issueVoucher(input: { permissionKey: string; branchId: string; supervisorId: string; supervisorName: string }): {
  token: string;
  expiresAt: number;
} {
  const payload: VoucherPayload = { ...input, typ: "supervisor_voucher", jti: crypto.randomUUID() };
  const token = jwt.sign(payload, config.jwtSecret, { expiresIn: VOUCHER_TTL_SEC });
  return { token, expiresAt: Date.now() + VOUCHER_TTL_SEC * 1000 };
}

/** `used` es el `Set` de jti ya consumidos de esta instancia del servidor (§app.ts: app.voucherStore). */
export function verifyVoucher(token: string, permissionKey: string, branchId: string, used: Set<string>): VoucherPayload {
  let payload: VoucherPayload;
  try {
    payload = jwt.verify(token, config.jwtSecret) as VoucherPayload;
  } catch {
    throw new AppError(403, "VOUCHER_INVALID", "El vale de autorización no es válido o ya expiró.");
  }

  if (payload.typ !== "supervisor_voucher" || payload.permissionKey !== permissionKey || payload.branchId !== branchId) {
    throw forbidden();
  }
  if (used.has(payload.jti)) {
    throw new AppError(403, "VOUCHER_USED", "Este vale de autorización ya se usó.");
  }
  used.add(payload.jti);
  return payload;
}
