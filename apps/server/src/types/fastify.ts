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
  }
  interface FastifyRequest {
    user?: AccessTokenPayload;
  }
}

export {};
