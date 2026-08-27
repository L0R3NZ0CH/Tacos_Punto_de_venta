import {
  DEFAULT_ROLE_PERMISSIONS,
  DEFAULTS,
  PERMISSIONS,
  SYSTEM_ROLES,
  generateId,
  hashPassword,
} from "@tacoos/shared";
import { schema, type TacoDb } from "../client.js";

/** Contraseña temporal documentada en README.md — el primer inicio de sesión obliga a cambiarla. */
export const ADMIN_TEMP_PASSWORD = "TacoOS#2026";

export interface SeedResult {
  orgId: string;
  branchId: string;
  adminUsername: string;
}

export async function seedDatabase(db: TacoDb): Promise<SeedResult | null> {
  const existing = await db.select().from(schema.organizations).limit(1);
  if (existing.length > 0) {
    return null;
  }

  const orgId = generateId();
  await db.insert(schema.organizations).values({ id: orgId, name: "Mi Taquería" });

  const branchId = generateId();
  await db.insert(schema.branches).values({
    id: branchId,
    orgId,
    name: "Sucursal Principal",
    timezone: "America/Mexico_City",
    businessDayCutoffMin: DEFAULTS.businessDayCutoffMin,
  });

  await db
    .insert(schema.permissions)
    .values(PERMISSIONS.map((p) => ({ key: p.key, module: p.module, description: p.description })));

  const roleIds: Record<(typeof SYSTEM_ROLES)[number], string> = {
    admin: generateId(),
    trabajador: generateId(),
  };

  for (const roleKey of SYSTEM_ROLES) {
    await db.insert(schema.roles).values({
      id: roleIds[roleKey],
      orgId,
      key: roleKey,
      name: roleKey === "admin" ? "Administrador" : "Trabajador",
      isSystem: true,
    });

    const grants = DEFAULT_ROLE_PERMISSIONS[roleKey];
    if (grants.length > 0) {
      await db.insert(schema.rolePermissions).values(grants.map((permissionKey) => ({ roleId: roleIds[roleKey], permissionKey })));
    }
  }

  const passwordHash = await hashPassword(ADMIN_TEMP_PASSWORD);
  await db.insert(schema.users).values({
    id: generateId(),
    orgId,
    username: "admin",
    passwordHash,
    fullName: "Administrador",
    roleId: roleIds.admin,
    mustChangePassword: true,
  });

  const categoryDefs = [
    { name: "Tacos", color: "#C1440E", sortOrder: 0 },
    { name: "Bebidas", color: "#1B6E5C", sortOrder: 1 },
    { name: "Extras", color: "#8A6D3B", sortOrder: 2 },
  ];
  const categoryIds: Record<string, string> = {};
  for (const cat of categoryDefs) {
    const catId = generateId();
    categoryIds[cat.name] = catId;
    await db.insert(schema.categories).values({ id: catId, branchId, ...cat });
  }

  const productDefs = [
    { name: "Taco al Pastor", category: "Tacos", priceCents: 1800, costCents: 720, sortOrder: 0 },
    { name: "Taco de Asada", category: "Tacos", priceCents: 2000, costCents: 800, sortOrder: 1 },
    { name: "Taco de Cabeza", category: "Tacos", priceCents: 2000, costCents: 800, sortOrder: 2 },
    { name: "Quesadilla", category: "Tacos", priceCents: 2500, costCents: 1000, sortOrder: 3 },
    { name: "Coca-Cola 600ml", category: "Bebidas", priceCents: 2500, costCents: 1500, sortOrder: 0 },
    { name: "Agua Natural 600ml", category: "Bebidas", priceCents: 1500, costCents: 700, sortOrder: 1 },
  ];
  for (const p of productDefs) {
    await db.insert(schema.products).values({
      id: generateId(),
      categoryId: categoryIds[p.category]!,
      name: p.name,
      priceCents: p.priceCents,
      costCents: p.costCents,
      taxRateBp: DEFAULTS.taxRateBp,
      taxIncluded: DEFAULTS.taxIncluded,
      sortOrder: p.sortOrder,
    });
  }

  return { orgId, branchId, adminUsername: "admin" };
}
