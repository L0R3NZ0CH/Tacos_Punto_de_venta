import { ADMIN_TEMP_PASSWORD, schema } from "@tacoos/db";
import { generateId, hashPassword } from "@tacoos/shared";
import { eq } from "drizzle-orm";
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

const WORKER_PASSWORD = "PastorTaquero123";

describe("autorización supervisora (vale de un solo uso)", () => {
  let app: FastifyInstance;
  let adminToken: string;
  let workerToken: string;

  beforeEach(async () => {
    app = await buildApp({ dbPath: ":memory:" });
    adminToken = await login(app);

    const roleRow = await app.db.select().from(schema.roles).where(eq(schema.roles.key, "trabajador")).limit(1);
    const orgRow = await app.db.select().from(schema.organizations).limit(1);
    await app.db.insert(schema.users).values({
      id: generateId(),
      orgId: orgRow[0]!.id,
      username: "taquero",
      passwordHash: await hashPassword(WORKER_PASSWORD),
      fullName: "Carlos",
      roleId: roleRow[0]!.id,
      mustChangePassword: false,
    });
    workerToken = await login(app, "taquero", WORKER_PASSWORD);
  });

  afterEach(async () => {
    await app.close();
  });

  async function firstPastorProductId(token: string): Promise<string> {
    const res = await app.inject({ method: "GET", url: "/products", headers: auth(token) });
    const product = res.json().products.find((p: { name: string }) => p.name === "Taco al Pastor");
    return product.id;
  }

  async function openOrderWithItem(token: string): Promise<string> {
    const pastorId = await firstPastorProductId(token);
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(token), payload: {} });
    const orderId = created.json().order.id;
    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(token), payload: { productId: pastorId, qty: 10 } }); // $180
    return orderId;
  }

  it("un trabajador sin sales.discount no puede aplicar descuentos directamente", async () => {
    const orderId = await openOrderWithItem(workerToken);
    const res = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/discounts`,
      headers: auth(workerToken),
      payload: { kind: "percentage", value: 10, reason: "Cliente frecuente" },
    });
    expect(res.statusCode).toBe(403);
  });

  it("rechaza autorizar con credenciales incorrectas", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/authorize",
      headers: auth(workerToken),
      payload: { permissionKey: "sales.discount", username: "admin", password: "clave-incorrecta" },
    });
    expect(res.statusCode).toBe(401);
  });

  it("rechaza autorizar si el supervisor no tiene el permiso pedido", async () => {
    // "taquero" existe pero no tiene sales.discount — se autoriza a sí mismo, debe fallar.
    const res = await app.inject({
      method: "POST",
      url: "/auth/authorize",
      headers: auth(workerToken),
      payload: { permissionKey: "sales.discount", username: "taquero", password: WORKER_PASSWORD },
    });
    expect(res.statusCode).toBe(403);
  });

  it("con un vale válido del admin, el trabajador puede aplicar el descuento y queda auditado con ambos usuarios", async () => {
    const orderId = await openOrderWithItem(workerToken);

    const authorize = await app.inject({
      method: "POST",
      url: "/auth/authorize",
      headers: auth(workerToken),
      payload: { permissionKey: "sales.discount", username: "admin", password: ADMIN_TEMP_PASSWORD },
    });
    expect(authorize.statusCode).toBe(200);
    const { authorizationToken } = authorize.json();
    expect(typeof authorizationToken).toBe("string");

    const discounted = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/discounts`,
      headers: auth(workerToken),
      payload: { kind: "percentage", value: 10, reason: "Cliente frecuente", authorizationToken },
    });
    expect(discounted.statusCode).toBe(200);
    expect(discounted.json().order.discountCents).toBe(1800);

    const logs = await app.db.select().from(schema.auditLogs).where(eq(schema.auditLogs.action, "order_discount"));
    expect(logs).toHaveLength(1);
    const after = JSON.parse(logs[0]!.afterJson!);
    expect(after.authorizedBy).toBeTruthy();

    const grantLogs = await app.db.select().from(schema.auditLogs).where(eq(schema.auditLogs.action, "authorization_granted"));
    expect(grantLogs).toHaveLength(1);
  });

  it("el mismo vale no se puede usar dos veces", async () => {
    const orderId1 = await openOrderWithItem(workerToken);
    const orderId2 = await openOrderWithItem(workerToken);

    const authorize = await app.inject({
      method: "POST",
      url: "/auth/authorize",
      headers: auth(workerToken),
      payload: { permissionKey: "sales.discount", username: "admin", password: ADMIN_TEMP_PASSWORD },
    });
    const { authorizationToken } = authorize.json();

    const first = await app.inject({
      method: "POST",
      url: `/orders/${orderId1}/discounts`,
      headers: auth(workerToken),
      payload: { kind: "fixed", value: 5, reason: "Descuento 1", authorizationToken },
    });
    expect(first.statusCode).toBe(200);

    const second = await app.inject({
      method: "POST",
      url: `/orders/${orderId2}/discounts`,
      headers: auth(workerToken),
      payload: { kind: "fixed", value: 5, reason: "Descuento 2", authorizationToken },
    });
    expect(second.statusCode).toBe(403);
    expect(second.json().error.code).toBe("VOUCHER_USED");
  });

  it("un vale emitido para sales.discount no sirve para orders.cancel", async () => {
    const orderId = await openOrderWithItem(workerToken);
    await app.inject({
      method: "POST",
      url: `/orders/${orderId}/payments`,
      headers: auth(workerToken),
      payload: { payments: [{ method: "cash", amountCents: 18000, tenderedCents: 18000 }] },
    });

    const authorize = await app.inject({
      method: "POST",
      url: "/auth/authorize",
      headers: auth(workerToken),
      payload: { permissionKey: "sales.discount", username: "admin", password: ADMIN_TEMP_PASSWORD },
    });
    const { authorizationToken } = authorize.json();

    const cancel = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/cancel`,
      headers: auth(workerToken),
      payload: { reason: "Cliente se arrepintió", authorizationToken },
    });
    expect(cancel.statusCode).toBe(403);
  });

  it("con un vale de orders.cancel, el trabajador puede cancelar una orden ya cobrada", async () => {
    const orderId = await openOrderWithItem(workerToken);
    await app.inject({
      method: "POST",
      url: `/orders/${orderId}/payments`,
      headers: auth(workerToken),
      payload: { payments: [{ method: "cash", amountCents: 18000, tenderedCents: 18000 }] },
    });

    const withoutVoucher = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/cancel`,
      headers: auth(workerToken),
      payload: { reason: "Cliente se arrepintió" },
    });
    expect(withoutVoucher.statusCode).toBe(403);

    const authorize = await app.inject({
      method: "POST",
      url: "/auth/authorize",
      headers: auth(workerToken),
      payload: { permissionKey: "orders.cancel", username: "admin", password: ADMIN_TEMP_PASSWORD },
    });
    const { authorizationToken } = authorize.json();

    const cancel = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/cancel`,
      headers: auth(workerToken),
      payload: { reason: "Cliente se arrepintió", authorizationToken },
    });
    expect(cancel.statusCode).toBe(200);
    expect(cancel.json().order.status).toBe("cancelled");
  });
});
