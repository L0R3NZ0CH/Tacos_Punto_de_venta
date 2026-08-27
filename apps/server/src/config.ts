import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DEFAULTS } from "@tacoos/shared";
import dotenv from "dotenv";

const envPath = process.env.TACOOS_ENV_PATH ?? path.join(process.cwd(), ".env");
dotenv.config({ path: envPath });

/**
 * Genera y persiste un secreto único por instalación la primera vez que el
 * servidor arranca. Nunca hay un secreto de ejemplo en el repositorio (§36).
 */
function ensureJwtSecret(): string {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const secret = crypto.randomBytes(48).toString("hex");
  fs.appendFileSync(envPath, `\nJWT_SECRET=${secret}\n`);
  process.env.JWT_SECRET = secret;
  return secret;
}

export const config = {
  port: Number(process.env.PORT ?? DEFAULTS.serverPort),
  dbPath: process.env.TACOOS_DB_PATH ?? path.join(process.cwd(), "tacoos.db"),
  jwtSecret: ensureJwtSecret(),
  accessTokenTtlMin: Number(process.env.JWT_ACCESS_TTL_MIN ?? 15),
  refreshTokenTtlDays: Number(process.env.JWT_REFRESH_TTL_DAYS ?? 30),
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
} as const;
