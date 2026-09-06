import type { TacoDb } from "@tacoos/db";
import type { DatabaseSync } from "node:sqlite";
import type { AccessTokenPayload } from "../lib/tokens.js";

// Módulo real (no un .d.ts ambiental suelto) importado explícitamente desde
// app.ts: así el aumento de tipos viaja con el paquete cuando otro paquete
// del monorepo (p. ej. @tacoos/desktop) compila @tacoos/server como
// dependencia con su propio tsconfig, que no incluiría un .d.ts ajeno.
declare module "fastify" {
  interface FastifyInstance {
    db: TacoDb;
    sqlite: DatabaseSync;
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requirePermission: (permissionKey: string) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requirePermissionOrVoucher: (permissionKey: string) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    /** jti de vales de autorización supervisora ya consumidos, por instancia del servidor (§lib/vouchers.ts). */
    voucherStore: Set<string>;
  }
  interface FastifyRequest {
    user?: AccessTokenPayload;
    /** Quién autorizó la acción con un vale supervisor, si el usuario no tenía el permiso directo. */
    supervisor?: { id: string; fullName: string };
  }
}

export {};
