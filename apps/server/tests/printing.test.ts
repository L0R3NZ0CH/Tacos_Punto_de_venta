import { ADMIN_TEMP_PASSWORD, schema } from "@tacoos/db";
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

describe("impresoras", () => {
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

  it("crea una impresora y la marca como predeterminada de su rol", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/printers",
      headers: auth(adminToken),
      payload: { name: "Caja", driver: "pdf", target: "n/a", role: "ticket", isDefault: true },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().printer.isDefault).toBe(true);
    expect(created.json().printer.charsPerLine).toBe(42);

    const list = await app.inject({ method: "GET", url: "/printers", headers: auth(adminToken) });
    expect(list.json().printers).toHaveLength(1);
  });

  it("solo puede haber una impresora predeterminada por rol", async () => {
    const first = await app.inject({
      method: "POST",
      url: "/printers",
      headers: auth(adminToken),
      payload: { name: "Caja 1", driver: "pdf", target: "n/a", role: "ticket", isDefault: true },
    });
    const second = await app.inject({
      method: "POST",
      url: "/printers",
      headers: auth(adminToken),
      payload: { name: "Caja 2", driver: "pdf", target: "n/a", role: "ticket", isDefault: true },
    });
    expect(second.json().printer.isDefault).toBe(true);

    const refreshedFirst = await app.inject({ method: "GET", url: `/printers`, headers: auth(adminToken) });
    const firstRow = refreshedFirst.json().printers.find((p: { id: string }) => p.id === first.json().printer.id);
    expect(firstRow.isDefault).toBe(false);
  });

  it("un trabajador no puede administrar impresoras (system.printers)", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/printers",
      headers: auth(adminToken),
      payload: { name: "Cocina", driver: "pdf", target: "n/a", role: "kitchen" },
    });
    expect(res.statusCode).toBe(201);

    // Revoca el permiso simulando un rol sin system.printers: usamos un usuario trabajador.
    const roleRow = await app.db.select().from(schema.roles).where(eq(schema.roles.key, "trabajador")).limit(1);
    const orgRow = await app.db.select().from(schema.organizations).limit(1);
    const { hashPassword, generateId } = await import("@tacoos/shared");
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

    const forbidden = await app.inject({
      method: "GET",
      url: "/printers",
      headers: auth(workerToken),
    });
    expect(forbidden.statusCode).toBe(403);
  });

  it("prueba una impresora con driver pdf y deja el trabajo como impreso", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/printers",
      headers: auth(adminToken),
      payload: { name: "Caja", driver: "pdf", target: "n/a", role: "ticket" },
    });
    const printerId = created.json().printer.id;

    const test = await app.inject({ method: "POST", url: `/printers/${printerId}/test`, headers: auth(adminToken) });
    expect(test.statusCode).toBe(200);
    expect(test.json().printed).toBe(true);

    const jobs = await app.db.select().from(schema.printJobs);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.status).toBe("printed");
  });

  it("devuelve una vista previa de texto sin necesitar una impresora configurada", async () => {
    const res = await app.inject({ method: "GET", url: "/printers/preview?paperWidth=mm58", headers: auth(adminToken) });
    expect(res.statusCode).toBe(200);
    expect(res.json().text).toContain("PÁGINA DE PRUEBA");
  });

  it("al cobrar, imprime el ticket automáticamente si hay una impresora de tickets predeterminada", async () => {
    await app.inject({
      method: "POST",
      url: "/printers",
      headers: auth(adminToken),
      payload: { name: "Caja", driver: "pdf", target: "n/a", role: "ticket", isDefault: true },
    });

    const pastorId = await firstPastorProductId();
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;
    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 2 } });

    const paid = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/payments`,
      headers: auth(adminToken),
      payload: { payments: [{ method: "cash", amountCents: 3600, tenderedCents: 4000 }] },
    });
    expect(paid.statusCode).toBe(200);

    const jobs = await app.db.select().from(schema.printJobs);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.kind).toBe("ticket");
    expect(jobs[0]!.status).toBe("printed");
    const payload = JSON.parse(jobs[0]!.payloadJson);
    expect(payload.preview).toContain("Taco al Pastor");
  });

  it("no falla el cobro si no hay ninguna impresora configurada", async () => {
    const pastorId = await firstPastorProductId();
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;
    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 1 } });

    const paid = await app.inject({
      method: "POST",
      url: `/orders/${orderId}/payments`,
      headers: auth(adminToken),
      payload: { payments: [{ method: "cash", amountCents: 1800, tenderedCents: 1800 }] },
    });
    expect(paid.statusCode).toBe(200);

    const reprint = await app.inject({ method: "POST", url: `/orders/${orderId}/print`, headers: auth(adminToken) });
    expect(reprint.statusCode).toBe(409);
    expect(reprint.json().error.code).toBe("NO_PRINTER");
  });

  it("reimprime a petición explícita", async () => {
    await app.inject({
      method: "POST",
      url: "/printers",
      headers: auth(adminToken),
      payload: { name: "Caja", driver: "pdf", target: "n/a", role: "ticket", isDefault: true },
    });
    const pastorId = await firstPastorProductId();
    const created = await app.inject({ method: "POST", url: "/orders", headers: auth(adminToken), payload: {} });
    const orderId = created.json().order.id;
    await app.inject({ method: "POST", url: `/orders/${orderId}/items`, headers: auth(adminToken), payload: { productId: pastorId, qty: 1 } });
    await app.inject({
      method: "POST",
      url: `/orders/${orderId}/payments`,
      headers: auth(adminToken),
      payload: { payments: [{ method: "cash", amountCents: 1800, tenderedCents: 1800 }] },
    });

    const reprint = await app.inject({ method: "POST", url: `/orders/${orderId}/print`, headers: auth(adminToken) });
    expect(reprint.statusCode).toBe(200);
    expect(reprint.json().printed).toBe(true);

    const jobs = await app.db.select().from(schema.printJobs);
    expect(jobs).toHaveLength(2); // uno automático al cobrar, otro manual
  });
});
