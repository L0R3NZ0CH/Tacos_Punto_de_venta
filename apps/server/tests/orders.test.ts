import { ADMIN_TEMP_PASSWORD } from "@tacoos/db";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

async function login(app: FastifyInstance, username = "admin", password = ADMIN_TEMP_PASSWORD) {
  const res = await app.inject({ method: "POST", url: "/auth/login", payload: { username, password } });
  return res.json().accessToken as string;
}

function auth(token: string) {
  return { authorization: `Bearer ${token}` };
}

describe("catalog + orders", () => {
  let app: FastifyInstance;
  let adminToken: string;

  beforeEach(async () => {
    app = await buildApp({ dbPath: ":memory:" });
    adminToken = await login(app);
  });

  afterEach(async () => {
    await app.close();
  });

  async function firstPastorProductId(): Promise<string> {
    const res = await app.inject({ method: "GET", url: "/products", headers: auth(adminToken) });
    const product = res.json().products.find((p: { name: string }) => p.name === "Taco al Pastor");
    return product.id;
  }

  it("lista las categorías y productos sembrados", async () => {
    const categories = await app.inject({ method: "GET", url: "/categories", headers: auth(adminToken) });
    expect(categories.statusCode).toBe(200);
    expect(categories.json().categories.map((c: { name: string }) => c.name).sort()).toEqual(["Bebidas", "Extras", "Tacos"]);

    const products = await app.inject({ method: "GET", url: "/products", headers: auth(adminToken) });
    expect(products.json().products).toHaveLength(6);
  });

  it("crea una orden, agrega productos y cobra en efectivo con cambio correcto", async () => {
    const pastorId = await firstPastorProductId();

    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    expect(created.statusCode).toBe(201);
    const orderId = created.json().order.id;
    expect(created.json().order.folio).toMatch(/^A-\d{6}$/);

    const withItem = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/items`,
      headers: auth(adminToken),
      payload: { productId: pastorId, qty: 3 },
    });
    expect(withItem.statusCode).toBe(200);
    expect(withItem.json().order.totalCents).toBe(5400); // 3 x $18.00

    const paid = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/payments`,
      headers: auth(adminToken),
      payload: { payments: [{ method: "cash", amountCents: 5400, tenderedCents: 6000 }] },
    });
    expect(paid.statusCode).toBe(200);
    expect(paid.json().order.status).toBe("paid");
    expect(paid.json().order.payments[0].changeCents).toBe(600);
  });

  it("tocar el mismo producto varias veces suma a la misma línea, no crea renglones repetidos", async () => {
    const pastorId = await firstPastorProductId();
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;

    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 1 } });
    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 1 } });
    const third = await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 1 } });

    expect(third.json().order.items).toHaveLength(1);
    expect(third.json().order.items[0].qty).toBe(3);
    expect(third.json().order.totalCents).toBe(5400);
  });

  it("rechaza cobrar si los pagos no suman el total de la orden", async () => {
    const pastorId = await firstPastorProductId();
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;
    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 1 } });

    const paid = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/payments`,
      headers: auth(adminToken),
      payload: { payments: [{ method: "cash", amountCents: 1000, tenderedCents: 1000 }] },
    });
    expect(paid.statusCode).toBe(400);
    expect(paid.json().error.code).toBe("PAYMENT_MISMATCH");
  });

  it("aplica un descuento porcentual y recalcula el total", async () => {
    const pastorId = await firstPastorProductId();
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;
    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 10 } }); // $180

    const discounted = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/discounts`,
      headers: auth(adminToken),
      payload: { kind: "percentage", value: 10, reason: "Cliente frecuente" },
    });
    expect(discounted.statusCode).toBe(200);
    expect(discounted.json().order.discountCents).toBe(1800); // 10% de $180
    expect(discounted.json().order.totalCents).toBe(16200);
  });

  it("no permite cobrar una orden vacía", async () => {
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;
    const paid = await app.inject({ method: "POST", url: `/orders/${orderId}/payments`, headers: auth(adminToken), payload: { payments: [] } });
    expect(paid.statusCode).toBe(400);
  });

  it("cancela una orden pendiente y queda registrada, no desaparece", async () => {
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;
    const cancelled = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/cancel`,
      headers: auth(adminToken),
      payload: { reason: "El cliente cambió de opinión" },
    });
    expect(cancelled.statusCode).toBe(200);
    expect(cancelled.json().order.status).toBe("cancelled");

    const fetched = await app.inject({ method: "GET", url: `/orders/${orderId}`, headers: auth(adminToken) });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json().order.status).toBe("cancelled");
  });

  it("un trabajador puede vender pero no administrar productos (§3)", async () => {
    await app.inject({
      method: "POST",
      url: "/auth/change-password",
      headers: auth(adminToken),
      payload: { currentPassword: ADMIN_TEMP_PASSWORD, newPassword: "NuevaClaveAdmin123", confirmPassword: "NuevaClaveAdmin123" },
    });

    const workerPassword = "PastorTaquero123";

    // Crea un usuario trabajador directamente en la BD sembrada, vía el rol 'trabajador'.
    const rolesModule = await import("@tacoos/db");
    const { schema } = rolesModule;
    const { eq } = await import("drizzle-orm");
    const { hashPassword, generateId } = await import("@tacoos/shared");

    const roleRow = await app.db.select().from(schema.roles).where(eq(schema.roles.key, "trabajador")).limit(1);
    const orgRow = await app.db.select().from(schema.organizations).limit(1);
    await app.db.insert(schema.users).values({
      id: generateId(),
      orgId: orgRow[0]!.id,
      username: "taquero",
      passwordHash: await hashPassword(workerPassword),
      fullName: "Carlos",
      roleId: roleRow[0]!.id,
      mustChangePassword: false,
    });

    const workerToken = await login(app, "taquero", workerPassword);

    const orderRes = await app.inject({ method: "POST", url: "/orders", headers: auth(workerToken), payload: {} });
    expect(orderRes.statusCode).toBe(201);

    const productRes = await app.inject({
      method: "POST",
      url: "/products",
      headers: auth(workerToken),
      payload: { categoryId: "00000000-0000-0000-0000-000000000000", name: "Hack", priceCents: 100 },
    });
    expect(productRes.statusCode).toBe(403);
    expect(productRes.json().error.code).toBe("FORBIDDEN");
  });
});
