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

describe("panel de ventas del día", () => {
  let app: FastifyInstance;
  let adminToken: string;

  beforeEach(async () => {
    app = await buildApp({ dbPath: ":memory:" });
    adminToken = await login(app);
  });

  afterEach(async () => {
    await app.close();
  });

  async function productId(name: string): Promise<string> {
    const res = await app.inject({ method: "GET", url: "/products", headers: auth(adminToken) });
    return res.json().products.find((p: { name: string }) => p.name === name).id;
  }

  async function sellOrder(items: { name: string; qty: number }[]): Promise<number> {
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;
    for (const item of items) {
      const id = await productId(item.name);
      await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: id, qty: item.qty } });
    }
    const orderRes = await app.inject({ method: "GET", url: `/orders/${orderId}`, headers: auth(adminToken) });
    const totalCents = orderRes.json().order.totalCents;
    const paid = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/payments`,
      headers: auth(adminToken),
      payload: { payments: [{ method: "cash", amountCents: totalCents, tenderedCents: totalCents }] },
    });
    return paid.json().order.totalCents as number;
  }

  it("sin ventas hoy, regresa el panel en ceros", async () => {
    const res = await app.inject({ method: "GET", url: "/dashboard/summary", headers: auth(adminToken) });
    expect(res.statusCode).toBe(200);
    expect(res.json().summary).toEqual({
      businessDay: expect.any(String),
      salesCents: 0,
      orderCount: 0,
      averageTicketCents: 0,
      topProduct: null,
    });
  });

  it("suma ventas del día, cuenta órdenes, calcula ticket promedio y el más vendido", async () => {
    const total1 = await sellOrder([{ name: "Taco al Pastor", qty: 3 }]); // 3 x $18 = $54
    const total2 = await sellOrder([{ name: "Taco al Pastor", qty: 1 }, { name: "Taco de Asada", qty: 1 }]); // $18 + $20 = $38

    const res = await app.inject({ method: "GET", url: "/dashboard/summary", headers: auth(adminToken) });
    const summary = res.json().summary;

    expect(summary.orderCount).toBe(2);
    expect(summary.salesCents).toBe(total1 + total2);
    expect(summary.averageTicketCents).toBe(Math.round((total1 + total2) / 2));
    expect(summary.topProduct).toEqual({ name: "Taco al Pastor", qty: 4 });
  });

  it("no cuenta órdenes pendientes ni canceladas", async () => {
    const pending = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const pastorId = await productId("Taco al Pastor");
    await app.inject({ method: "POST", url: `/orders/${pending.json().order.id}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 5 } });

    const cancelled = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    await app.inject({ method: "POST", url: `/orders/${cancelled.json().order.id}/cancel`, headers: auth(adminToken), payload: { reason: "prueba" } });

    const res = await app.inject({ method: "GET", url: "/dashboard/summary", headers: auth(adminToken) });
    expect(res.json().summary.orderCount).toBe(0);
    expect(res.json().summary.salesCents).toBe(0);
  });

  it("un trabajador sin reports.view no puede ver el panel", async () => {
    const roleRow = await app.db.select().from(schema.roles).where(eq(schema.roles.key, "trabajador")).limit(1);
    const orgRow = await app.db.select().from(schema.organizations).limit(1);
    await app.db.insert(schema.users).values({
      id: generateId(),
      orgId: orgRow[0]!.id,
      username: "taquero",
      passwordHash: await hashPassword("PastorTaquero123"),
      fullName: "Carlos",
      roleId: roleRow[0]!.id,
      mustChangePassword: false,
    });
    const workerToken = await login(app, "taquero", "PastorTaquero123");

    const res = await app.inject({ method: "GET", url: "/dashboard/summary", headers: auth(workerToken) });
    expect(res.statusCode).toBe(403);
  });
});
