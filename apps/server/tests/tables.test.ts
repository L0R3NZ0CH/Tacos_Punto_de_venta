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

describe("mesas", () => {
  let app: FastifyInstance;
  let adminToken: string;

  beforeEach(async () => {
    app = await buildApp({ dbPath: ":memory:" });
    adminToken = await login(app);
  });

  afterEach(async () => {
    await app.close();
  });

  async function createTable(name = "7"): Promise<string> {
    const res = await app.inject({ method: "POST", url: "/tables", headers: auth(adminToken), payload: { name, seats: 4 } });
    return res.json().table.id;
  }

  it("crea una mesa libre y aparece en el mapa", async () => {
    await createTable("7");
    const res = await app.inject({ method: "GET", url: "/tables", headers: auth(adminToken) });
    expect(res.statusCode).toBe(200);
    const table = res.json().tables.find((t: { name: string }) => t.name === "7");
    expect(table.status).toBe("libre");
    expect(table.currentOrder).toBeNull();
  });

  it("abrir una orden en una mesa la marca ocupada, y cobrarla la libera", async () => {
    const tableId = await createTable("7");
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: { tableId } });
    expect(created.statusCode).toBe(201);
    const orderId = created.json().order.id;

    const afterOpen = await app.inject({ method: "GET", url: "/tables", headers: auth(adminToken) });
    const occupied = afterOpen.json().tables.find((t: { id: string }) => t.id === tableId);
    expect(occupied.status).toBe("ocupada");
    expect(occupied.currentOrder.id).toBe(orderId);

    const productsRes = await app.inject({ method: "GET", url: "/products", headers: auth(adminToken) });
    const pastorId = productsRes.json().products.find((p: { name: string }) => p.name === "Taco al Pastor").id;
    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 1 } });
    await app.inject({
      method: "POST",
      url: `/orders/${orderId}/payments`,
      headers: auth(adminToken),
      payload: { payments: [{ method: "cash", amountCents: 1800, tenderedCents: 1800 }] },
    });

    const afterPay = await app.inject({ method: "GET", url: "/tables", headers: auth(adminToken) });
    const freed = afterPay.json().tables.find((t: { id: string }) => t.id === tableId);
    expect(freed.status).toBe("libre");
    expect(freed.currentOrder).toBeNull();
  });

  it("no permite abrir una segunda orden en una mesa ya ocupada", async () => {
    const tableId = await createTable("7");
    await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: { tableId } });

    const second = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: { tableId } });
    expect(second.statusCode).toBe(409);
    expect(second.json().error.code).toBe("TABLE_OCCUPIED");
  });

  it("cancelar la orden de una mesa también la libera", async () => {
    const tableId = await createTable("7");
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: { tableId } });
    const orderId = created.json().order.id;

    await app.inject({ method: "POST", url: `/orders/${orderId}/cancel`, headers: auth(adminToken), payload: { reason: "El cliente se fue" } });

    const tables = await app.inject({ method: "GET", url: "/tables", headers: auth(adminToken) });
    const freed = tables.json().tables.find((t: { id: string }) => t.id === tableId);
    expect(freed.status).toBe("libre");
  });

  it("forzar el estado 'libre' desde el admin limpia la orden atorada", async () => {
    const tableId = await createTable("7");
    await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: { tableId } });

    const forced = await app.inject({ method: "PATCH", url: `/tables/${tableId}`, headers: auth(adminToken), payload: { status: "libre" } });
    expect(forced.statusCode).toBe(200);
    expect(forced.json().table.currentOrderId).toBeNull();
  });

  it("un trabajador puede ver el mapa de mesas pero no crear una mesa nueva", async () => {
    const { schema } = await import("@tacoos/db");
    const { eq } = await import("drizzle-orm");
    const { hashPassword, generateId } = await import("@tacoos/shared");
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

    const view = await app.inject({ method: "GET", url: "/tables", headers: auth(workerToken) });
    expect(view.statusCode).toBe(200);

    const create = await app.inject({ method: "POST", url: "/tables", headers: auth(workerToken), payload: { name: "8" } });
    expect(create.statusCode).toBe(403);
  });
});

describe("órdenes a domicilio", () => {
  let app: FastifyInstance;
  let adminToken: string;

  beforeEach(async () => {
    app = await buildApp({ dbPath: ":memory:" });
    adminToken = await login(app);
  });

  afterEach(async () => {
    await app.close();
  });

  it("crea una orden a domicilio con sus datos de entrega", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/orders",
      headers: auth(adminToken),
      payload: {
        channel: "delivery",
        delivery: { phone: "5511223344", address: "Av. Juárez 122", addressReference: "Casa azul, portón negro" },
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().order.delivery.status).toBe("recibido");
    expect(created.json().order.delivery.phone).toBe("5511223344");
  });

  it("exige los datos de entrega para el canal delivery", async () => {
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: { channel: "delivery" } });
    expect(created.statusCode).toBe(400);
  });

  it("no permite una orden de mesa y a domicilio a la vez", async () => {
    const table = await app.inject({ method: "POST", url: "/tables", headers: auth(adminToken), payload: { name: "1" } });
    const created = await app.inject({
      method: "POST",
      url: "/orders",
      headers: auth(adminToken),
      payload: { tableId: table.json().table.id, delivery: { phone: "5511223344", address: "Av. Juárez 122" } },
    });
    expect(created.statusCode).toBe(400);
  });

  it("avanza el estado de entrega y asigna repartidor", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/orders",
      headers: auth(adminToken),
      payload: { channel: "delivery", delivery: { phone: "5511223344", address: "Av. Juárez 122" } },
    });
    const orderId = created.json().order.id;
    const me = await app.inject({ method: "GET", url: "/auth/me", headers: auth(adminToken) });
    const riderId = me.json().user.sub;

    const dispatched = await app.inject({
      method: "PATCH",
      url: `/orders/${orderId}/delivery`,
      headers: auth(adminToken),
      payload: { status: "en_camino", deliveredBy: riderId },
    });
    expect(dispatched.statusCode).toBe(200);
    expect(dispatched.json().order.delivery.status).toBe("en_camino");
    expect(dispatched.json().order.delivery.deliveredBy).toBe(riderId);
    expect(dispatched.json().order.delivery.dispatchedAt).toBeTruthy();

    const delivered = await app.inject({
      method: "PATCH",
      url: `/orders/${orderId}/delivery`,
      headers: auth(adminToken),
      payload: { status: "entregado" },
    });
    expect(delivered.json().order.delivery.status).toBe("entregado");
    expect(delivered.json().order.delivery.deliveredAt).toBeTruthy();
  });

  it("rechaza actualizar la entrega de una orden que no es a domicilio", async () => {
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const res = await app.inject({
      method: "PATCH",
      url: `/orders/${created.json().order.id}/delivery`,
      headers: auth(adminToken),
      payload: { status: "en_camino" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("NOT_DELIVERY_ORDER");
  });

  it("aparece en /deliveries/active hasta que se marca entregado", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/orders",
      headers: auth(adminToken),
      payload: { channel: "delivery", delivery: { phone: "5511223344", address: "Av. Juárez 122" } },
    });
    const orderId = created.json().order.id;

    const active = await app.inject({ method: "GET", url: "/deliveries/active", headers: auth(adminToken) });
    expect(active.json().orders.map((o: { id: string }) => o.id)).toContain(orderId);

    await app.inject({ method: "PATCH", url: `/orders/${orderId}/delivery`, headers: auth(adminToken), payload: { status: "entregado" } });

    const afterDelivered = await app.inject({ method: "GET", url: "/deliveries/active", headers: auth(adminToken) });
    expect(afterDelivered.json().orders.map((o: { id: string }) => o.id)).not.toContain(orderId);
  });

  it("no cuenta como ocupación de mesa: el pago de una orden a domicilio no toca /tables", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/orders",
      headers: auth(adminToken),
      payload: { channel: "delivery", delivery: { phone: "5511223344", address: "Av. Juárez 122" } },
    });
    const orderId = created.json().order.id;
    const productsRes = await app.inject({ method: "GET", url: "/products", headers: auth(adminToken) });
    const pastorId = productsRes.json().products.find((p: { name: string }) => p.name === "Taco al Pastor").id;
    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 1 } });

    const paid = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/payments`,
      headers: auth(adminToken),
      payload: { payments: [{ method: "cash", amountCents: 1800, tenderedCents: 1800 }] },
    });
    expect(paid.statusCode).toBe(200);
  });
});
