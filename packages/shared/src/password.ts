import crypto from "node:crypto";
import { argon2Verify, argon2id } from "hash-wasm";

/**
 * Argon2id vía WASM (hash-wasm), no el paquete nativo `argon2`: evita
 * recompilar un módulo nativo contra el ABI de Electron en cada instalador
 * — el mismo módulo funciona sin cambios en Node y en Electron. Parámetros
 * según el perfil recomendado por OWASP para memoria restringida
 * (m=19 MiB, t=2, p=1).
 */
const ARGON2_PARAMS = {
  memorySize: 19_456,
  iterations: 2,
  parallelism: 1,
  hashLength: 32,
} as const;

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  return argon2id({
    password,
    salt,
    ...ARGON2_PARAMS,
    outputType: "encoded",
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2Verify({ hash, password });
}
