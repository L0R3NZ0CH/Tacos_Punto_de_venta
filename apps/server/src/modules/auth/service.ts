import { generateId, hashPassword, verifyPassword } from "@tacoos/shared";
import { schema, type TacoDb } from "@tacoos/db";
import { and, eq, isNull } from "drizzle-orm";
import { AppError, accountLocked, forbidden, invalidCredentials, notFound, unauthorized } from "../../lib/errors.js";
import { generateRefreshToken, hashToken, signAccessToken } from "../../lib/tokens.js";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export async function getEffectivePermissions(db: TacoDb, roleId: string, userId: string): Promise<string[]> {
  const roleGrants = await db
    .select({ key: schema.rolePermissions.permissionKey })
    .from(schema.rolePermissions)
    .where(eq(schema.rolePermissions.roleId, roleId));

  const userGrants = await db
    .select({ key: schema.userPermissions.permissionKey, effect: schema.userPermissions.effect })
    .from(schema.userPermissions)
    .where(eq(schema.userPermissions.userId, userId));

  const effective = new Set(roleGrants.map((g) => g.key));
  for (const grant of userGrants) {
    if (grant.effect === "allow") effective.add(grant.key);
    if (grant.effect === "deny") effective.delete(grant.key);
  }
  return [...effective];
}

async function issueSession(db: TacoDb, user: typeof schema.users.$inferSelect) {
  const branch = await db.select().from(schema.branches).where(eq(schema.branches.orgId, user.orgId)).limit(1);
  if (branch.length === 0) throw new AppError(500, "NO_BRANCH", "La organización no tiene una sucursal configurada.");

  const permissions = await getEffectivePermissions(db, user.roleId, user.id);
  const accessToken = signAccessToken({
    sub: user.id,
    orgId: user.orgId,
    branchId: branch[0]!.id,
    roleId: user.roleId,
    username: user.username,
    permissions,
  });

  const refresh = generateRefreshToken();
  await db.insert(schema.refreshTokens).values({
    id: generateId(),
    userId: user.id,
    tokenHash: refresh.hash,
    expiresAt: refresh.expiresAt,
  });

  return {
    accessToken,
    refreshToken: refresh.raw,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      mustChangePassword: user.mustChangePassword,
      permissions,
    },
  };
}

export async function login(db: TacoDb, username: string, password: string) {
  const rows = await db
    .select()
    .from(schema.users)
    .where(and(eq(schema.users.username, username), isNull(schema.users.deletedAt)))
    .limit(1);
  const user = rows[0];
  if (!user || !user.active) throw invalidCredentials();

  if (user.lockedUntil && user.lockedUntil > Date.now()) {
    throw accountLocked();
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    const failedAttempts = user.failedAttempts + 1;
    const lockedUntil = failedAttempts >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCKOUT_MS : null;
    await db
      .update(schema.users)
      .set({ failedAttempts, lockedUntil })
      .where(eq(schema.users.id, user.id));
    throw lockedUntil ? accountLocked() : invalidCredentials();
  }

  if (user.failedAttempts > 0 || user.lockedUntil) {
    await db.update(schema.users).set({ failedAttempts: 0, lockedUntil: null }).where(eq(schema.users.id, user.id));
  }

  return issueSession(db, user);
}

export async function pinLogin(db: TacoDb, username: string, pin: string) {
  const rows = await db
    .select()
    .from(schema.users)
    .where(and(eq(schema.users.username, username), isNull(schema.users.deletedAt)))
    .limit(1);
  const user = rows[0];
  if (!user || !user.active || !user.pinHash) throw invalidCredentials();
  if (user.lockedUntil && user.lockedUntil > Date.now()) throw accountLocked();

  const valid = await verifyPassword(user.pinHash, pin);
  if (!valid) throw invalidCredentials();

  return issueSession(db, user);
}

export async function refreshSession(db: TacoDb, rawToken: string) {
  const hash = hashToken(rawToken);
  const rows = await db.select().from(schema.refreshTokens).where(eq(schema.refreshTokens.tokenHash, hash)).limit(1);
  const stored = rows[0];
  if (!stored || stored.revokedAt || stored.expiresAt < Date.now()) {
    throw unauthorized("La sesión ya no es válida. Vuelve a iniciar sesión.");
  }

  await db.update(schema.refreshTokens).set({ revokedAt: Date.now() }).where(eq(schema.refreshTokens.id, stored.id));

  const userRows = await db.select().from(schema.users).where(eq(schema.users.id, stored.userId)).limit(1);
  const user = userRows[0];
  if (!user || !user.active) throw unauthorized();

  return issueSession(db, user);
}

export async function logout(db: TacoDb, rawToken: string): Promise<void> {
  const hash = hashToken(rawToken);
  await db.update(schema.refreshTokens).set({ revokedAt: Date.now() }).where(eq(schema.refreshTokens.tokenHash, hash));
}

/**
 * Valida las credenciales de un supervisor y que tenga el permiso pedido,
 * sin abrir una sesión para él (§00 — autorización supervisora: el cajero
 * sigue siendo quien opera, el supervisor solo desbloquea la acción).
 */
export async function authorizeAction(db: TacoDb, username: string, password: string, permissionKey: string) {
  const rows = await db
    .select()
    .from(schema.users)
    .where(and(eq(schema.users.username, username), isNull(schema.users.deletedAt)))
    .limit(1);
  const user = rows[0];
  if (!user || !user.active) throw invalidCredentials();
  if (user.lockedUntil && user.lockedUntil > Date.now()) throw accountLocked();

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) throw invalidCredentials();

  const permissions = await getEffectivePermissions(db, user.roleId, user.id);
  if (!permissions.includes(permissionKey)) throw forbidden();

  return user;
}

export async function changePassword(
  db: TacoDb,
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const rows = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  const user = rows[0];
  if (!user) throw notFound("usuario");

  const valid = await verifyPassword(user.passwordHash, currentPassword);
  if (!valid) throw new AppError(400, "INVALID_PASSWORD", "La contraseña actual no es correcta.");

  const passwordHash = await hashPassword(newPassword);
  await db
    .update(schema.users)
    .set({ passwordHash, mustChangePassword: false })
    .where(eq(schema.users.id, userId));
}
