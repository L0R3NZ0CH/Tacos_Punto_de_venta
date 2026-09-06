import { generateId, hashPassword } from "@tacoos/shared";
import { schema, type TacoDb } from "@tacoos/db";
import type { ResetPasswordInput, RoleCreateInput, UserCreateInput, UserUpdateInput } from "@tacoos/shared";
import { and, eq, isNull } from "drizzle-orm";
import { AppError, notFound } from "../../lib/errors.js";

const userColumns = {
  id: schema.users.id,
  username: schema.users.username,
  fullName: schema.users.fullName,
  roleId: schema.users.roleId,
  roleName: schema.roles.name,
  active: schema.users.active,
  mustChangePassword: schema.users.mustChangePassword,
  lockedUntil: schema.users.lockedUntil,
};

export async function listUsers(db: TacoDb, orgId: string) {
  return db
    .select(userColumns)
    .from(schema.users)
    .innerJoin(schema.roles, eq(schema.roles.id, schema.users.roleId))
    .where(and(eq(schema.users.orgId, orgId), isNull(schema.users.deletedAt)));
}

/**
 * Directorio mínimo (id + nombre) para pickers operativos — asignar
 * repartidor a un pedido, por ejemplo — que no deben exigir `users.manage`:
 * cualquiera que pueda operar necesita saber quién más está activo.
 */
export async function listActiveUserNames(db: TacoDb, orgId: string) {
  return db
    .select({ id: schema.users.id, fullName: schema.users.fullName })
    .from(schema.users)
    .where(and(eq(schema.users.orgId, orgId), eq(schema.users.active, true), isNull(schema.users.deletedAt)));
}

async function getUser(db: TacoDb, id: string) {
  const rows = await db.select(userColumns).from(schema.users).innerJoin(schema.roles, eq(schema.roles.id, schema.users.roleId)).where(eq(schema.users.id, id)).limit(1);
  const user = rows[0];
  if (!user) throw notFound("usuario");
  return user;
}

async function assertUsernameAvailable(db: TacoDb, orgId: string, username: string, excludeUserId?: string): Promise<void> {
  const rows = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(and(eq(schema.users.orgId, orgId), eq(schema.users.username, username)));
  if (rows.some((r) => r.id !== excludeUserId)) {
    throw new AppError(409, "USERNAME_TAKEN", "Ese nombre de usuario ya existe.");
  }
}

async function assertRoleInOrg(db: TacoDb, orgId: string, roleId: string): Promise<void> {
  const rows = await db.select({ id: schema.roles.id }).from(schema.roles).where(and(eq(schema.roles.id, roleId), eq(schema.roles.orgId, orgId))).limit(1);
  if (rows.length === 0) throw notFound("rol");
}

export async function createUser(db: TacoDb, orgId: string, input: UserCreateInput) {
  await assertUsernameAvailable(db, orgId, input.username);
  await assertRoleInOrg(db, orgId, input.roleId);

  const id = generateId();
  const passwordHash = await hashPassword(input.password);
  await db.insert(schema.users).values({
    id,
    orgId,
    username: input.username,
    passwordHash,
    fullName: input.fullName,
    roleId: input.roleId,
    mustChangePassword: true,
  });
  return getUser(db, id);
}

export async function updateUser(db: TacoDb, orgId: string, userId: string, input: UserUpdateInput) {
  const existing = await getUser(db, userId);
  if (input.roleId) await assertRoleInOrg(db, orgId, input.roleId);

  await db
    .update(schema.users)
    .set({
      fullName: input.fullName ?? existing.fullName,
      roleId: input.roleId ?? existing.roleId,
      active: input.active ?? existing.active,
    })
    .where(eq(schema.users.id, userId));

  if (input.active === false) {
    await db.update(schema.refreshTokens).set({ revokedAt: Date.now() }).where(eq(schema.refreshTokens.userId, userId));
  }

  return getUser(db, userId);
}

/** Contraseña temporal fijada por un administrador: fuerza el cambio en el siguiente login y cierra sesiones activas (§12). */
export async function resetPassword(db: TacoDb, userId: string, input: ResetPasswordInput): Promise<void> {
  await getUser(db, userId);
  const passwordHash = await hashPassword(input.newPassword);
  await db
    .update(schema.users)
    .set({ passwordHash, mustChangePassword: true, failedAttempts: 0, lockedUntil: null })
    .where(eq(schema.users.id, userId));
  await db.update(schema.refreshTokens).set({ revokedAt: Date.now() }).where(eq(schema.refreshTokens.userId, userId));
}

export async function listRoles(db: TacoDb, orgId: string) {
  const roles = await db.select().from(schema.roles).where(eq(schema.roles.orgId, orgId));
  const grants = await db.select().from(schema.rolePermissions);
  return roles.map((role) => ({
    ...role,
    permissionKeys: grants.filter((g) => g.roleId === role.id).map((g) => g.permissionKey),
  }));
}

export async function createRole(db: TacoDb, orgId: string, input: RoleCreateInput) {
  const existing = await db
    .select({ id: schema.roles.id })
    .from(schema.roles)
    .where(and(eq(schema.roles.orgId, orgId), eq(schema.roles.key, input.key)));
  if (existing.length > 0) throw new AppError(409, "ROLE_KEY_TAKEN", "Ya existe un rol con esa clave.");

  const id = generateId();
  await db.insert(schema.roles).values({ id, orgId, key: input.key, name: input.name, isSystem: false });
  return { id, orgId, key: input.key, name: input.name, isSystem: false, permissionKeys: [] as string[] };
}

export async function setRolePermissions(db: TacoDb, roleId: string, permissionKeys: string[]) {
  const roleRows = await db.select().from(schema.roles).where(eq(schema.roles.id, roleId)).limit(1);
  const role = roleRows[0];
  if (!role) throw notFound("rol");

  const known = new Set((await db.select({ key: schema.permissions.key }).from(schema.permissions)).map((p) => p.key));
  const validKeys = permissionKeys.filter((key) => known.has(key));

  await db.delete(schema.rolePermissions).where(eq(schema.rolePermissions.roleId, roleId));
  if (validKeys.length > 0) {
    await db.insert(schema.rolePermissions).values(validKeys.map((permissionKey) => ({ roleId, permissionKey })));
  }

  return { ...role, permissionKeys: validKeys };
}

export async function listPermissions(db: TacoDb) {
  return db.select().from(schema.permissions);
}
