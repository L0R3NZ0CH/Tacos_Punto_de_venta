import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS, SYSTEM_ROLES } from "@tacoos/shared";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { schema } from "../client.js";
import { createTestDb } from "../testing.js";

describe("seedDatabase", () => {
  it("crea la organización, la sucursal y el admin con contraseña temporal", async () => {
    const { db, close } = await createTestDb({ seed: true });
    try {
      const orgs = await db.select().from(schema.organizations);
      expect(orgs).toHaveLength(1);
      expect(orgs[0]?.name).toBe("Mi Taquería");

      const branches = await db.select().from(schema.branches);
      expect(branches).toHaveLength(1);
      expect(branches[0]?.businessDayCutoffMin).toBe(300); // corte 5:00 AM confirmado

      const admin = await db.select().from(schema.users);
      expect(admin).toHaveLength(1);
      expect(admin[0]?.username).toBe("admin");
      expect(admin[0]?.mustChangePassword).toBe(true);
    } finally {
      close();
    }
  });

  it("siembra el catálogo mínimo de §45: 3 categorías y 6 productos", async () => {
    const { db, close } = await createTestDb({ seed: true });
    try {
      const categories = await db.select().from(schema.categories);
      expect(categories.map((c) => c.name).sort()).toEqual(["Bebidas", "Extras", "Tacos"]);

      const products = await db.select().from(schema.products);
      expect(products).toHaveLength(6);
      expect(products.every((p) => p.priceCents > 0)).toBe(true);
    } finally {
      close();
    }
  });

  it("otorga al rol trabajador solo los permisos permitidos por §3", async () => {
    const { db, close } = await createTestDb({ seed: true });
    try {
      const roles = await db.select().from(schema.roles);
      const trabajador = roles.find((r) => r.key === "trabajador");
      expect(trabajador).toBeDefined();

      const grants = await db
        .select({ key: schema.rolePermissions.permissionKey })
        .from(schema.rolePermissions)
        .where(eq(schema.rolePermissions.roleId, trabajador!.id));

      expect(grants.map((g) => g.key).sort()).toEqual([...DEFAULT_ROLE_PERMISSIONS.trabajador].sort());
      expect(grants.map((g) => g.key)).not.toContain("hr.manage");
      expect(grants.map((g) => g.key)).not.toContain("products.manage");
    } finally {
      close();
    }
  });

  it("es idempotente: sembrar dos veces no duplica datos", async () => {
    const { db, close } = await createTestDb({ seed: true });
    try {
      const { seedDatabase } = await import("./seed.js");
      const second = await seedDatabase(db);
      expect(second).toBeNull();

      const orgs = await db.select().from(schema.organizations);
      expect(orgs).toHaveLength(1);
    } finally {
      close();
    }
  });

  it("registra el catálogo completo de permisos definido en @tacoos/shared", async () => {
    const { db, close } = await createTestDb({ seed: true });
    try {
      const rows = await db.select().from(schema.permissions);
      expect(rows).toHaveLength(PERMISSIONS.length);
      expect(SYSTEM_ROLES).toEqual(["admin", "trabajador"]);
    } finally {
      close();
    }
  });
});
