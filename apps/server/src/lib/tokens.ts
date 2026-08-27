import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { config } from "../config.js";

export interface AccessTokenPayload {
  sub: string; // userId
  orgId: string;
  branchId: string;
  roleId: string;
  username: string;
  permissions: string[];
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: `${config.accessTokenTtlMin}m` });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, config.jwtSecret) as AccessTokenPayload;
}

export function generateRefreshToken(): { raw: string; hash: string; expiresAt: number } {
  const raw = crypto.randomBytes(32).toString("hex");
  const hash = hashToken(raw);
  const expiresAt = Date.now() + config.refreshTokenTtlDays * 24 * 60 * 60 * 1000;
  return { raw, hash, expiresAt };
}

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}
