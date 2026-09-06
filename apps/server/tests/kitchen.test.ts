import { ADMIN_TEMP_PASSWORD, schema } from "@tacoos/db";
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

describe("cocina (KDS)", () => {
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

  it("una orden con productos pero sin enviar no aparece en la cola de cocina", async () => {
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;
    const pastorId = await productId("Taco al Pastor");
    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 2 } });

    const queue = await app.inject({ method: "GET", url: "/kitchen/orders", headers: auth(adminToken) });
    expect(queue.json().orders).toHaveLength(0);
  });

  it("enviar a cocina la hace aparecer en la cola, con contexto de mesa", async () => {
    const table = await app.inject({ method: "POST", url: "/tables", headers: auth(adminToken), payload: { name: "3" } });
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: { tableId: table.json().table.id } });
    const orderId = created.json().order.id;
    const pastorId = await productId("Taco al Pastor");
    await app.inject({
      method: "POST",
      url: `/orders/${orderId}/items`,
      headers: auth(adminToken),
      payload: { productId: pastorId, qty: 2, note: "sin cebolla" },
    });

    const sent = await app.inject({ method: "POST", url: `/orders/${orderId}/send-kitchen`, headers: auth(adminToken) });
    expect(sent.statusCode).toBe(200);

    const queue = await app.inject({ method: "GET", url: "/kitchen/orders", headers: auth(adminToken) });
    expect(queue.json().orders).toHaveLength(1);
    const order = queue.json().orders[0];
    expect(order.contextLabel).toBe("Mesa 3");
    expect(order.items).toHaveLength(1);
    expect(order.items[0].qty).toBe(2);
    expect(order.items[0].note).toBe("sin cebolla");
    expect(order.items[0].kitchenStatus).toBe("new");
  });

  it("agregar más productos después de enviar solo manda lo nuevo a la cola de tiempos, pero no reenvía lo viejo", async () => {
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;
    const pastorId = await productId("Taco al Pastor");
    const asadaId = await productId("Taco de Asada");

    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 1 } });
    await app.inject({ method: "POST", url: `/orders/${orderId}/send-kitchen`, headers: auth(adminToken) });

    const firstSentAt = (await app.inject({ method: "GET", url: "/kitchen/orders", headers: auth(adminToken) })).json().orders[0].items[0].sentAt;

    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: asadaId, qty: 1 } });
    await app.inject({ method: "POST", url: `/orders/${orderId}/send-kitchen`, headers: auth(adminToken) });

    const queue = await app.inject({ method: "GET", url: "/kitchen/orders", headers: auth(adminToken) });
    const items = queue.json().orders[0].items;
    expect(items).toHaveLength(2);
    const pastorItem = items.find((i: { nameSnapshot: string }) => i.nameSnapshot === "Taco al Pastor");
    expect(pastorItem.sentAt).toBe(firstSentAt); // no se reenvía: conserva su sentAt original
  });

  it("avanza el estado de una partida y desaparece de la cola al marcarla entregada", async () => {
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;
    const pastorId = await productId("Taco al Pastor");
    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 1 } });
    await app.inject({ method: "POST", url: `/orders/${orderId}/send-kitchen`, headers: auth(adminToken) });

    const itemId = (await app.inject({ method: "GET", url: "/kitchen/orders", headers: auth(adminToken) })).json().orders[0].items[0].id;

    const preparing = await app.inject({ method: "PATCH", url: `/kitchen/items/${itemId}`, headers: auth(adminToken), payload: { status: "preparing" } });
    expect(preparing.statusCode).toBe(200);
    expect(preparing.json().item.kitchenStatus).toBe("preparing");

    const stillThere = await app.inject({ method: "GET", url: "/kitchen/orders", headers: auth(adminToken) });
    expect(stillThere.json().orders).toHaveLength(1);

    await app.inject({ method: "PATCH", url: `/kitchen/items/${itemId}`, headers: auth(adminToken), payload: { status: "delivered" } });
    const gone = await app.inject({ method: "GET", url: "/kitchen/orders", headers: auth(adminToken) });
    expect(gone.json().orders).toHaveLength(0);
  });

  it("un trabajador sí puede ver y actualizar la cocina (kitchen.view por defecto)", async () => {
    const { hashPassword, generateId } = await import("@tacoos/shared");
    const { eq } = await import("drizzle-orm");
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

    const res = await app.inject({ method: "GET", url: "/kitchen/orders", headers: auth(workerToken) });
    expect(res.statusCode).toBe(200);
  });
});
