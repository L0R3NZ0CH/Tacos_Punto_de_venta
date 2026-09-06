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

describe("administración de catálogo", () => {
  let app: FastifyInstance;
  let adminToken: string;

  beforeEach(async () => {
    app = await buildApp({ dbPath: ":memory:" });
    adminToken = await login(app);
  });

  afterEach(async () => {
    await app.close();
  });

  it("crea una categoría y la lista en /categories", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/categories",
      headers: auth(adminToken),
      payload: { name: "Postres", color: "#E85D3B" },
    });
    expect(created.statusCode).toBe(201);

    const list = await app.inject({ method: "GET", url: "/categories", headers: auth(adminToken) });
    expect(list.json().categories.map((c: { name: string }) => c.name)).toContain("Postres");
  });

  it("al desactivar una categoría desaparece de /categories pero sigue visible con includeInactive", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/categories",
      headers: auth(adminToken),
      payload: { name: "Temporal" },
    });
    const id = created.json().category.id;

    await app.inject({ method: "PATCH", url: `/categories/${id}`, headers: auth(adminToken), payload: { active: false } });

    const activeOnly = await app.inject({ method: "GET", url: "/categories", headers: auth(adminToken) });
    expect(activeOnly.json().categories.map((c: { id: string }) => c.id)).not.toContain(id);

    const withInactive = await app.inject({ method: "GET", url: "/categories?includeInactive=1", headers: auth(adminToken) });
    const found = withInactive.json().categories.find((c: { id: string }) => c.id === id);
    expect(found).toBeTruthy();
    expect(found.active).toBe(false);
  });

  it("crea un producto en una categoría existente", async () => {
    const categories = await app.inject({ method: "GET", url: "/categories", headers: auth(adminToken) });
    const tacos = categories.json().categories.find((c: { name: string }) => c.name === "Tacos");

    const created = await app.inject({
      method: "POST",
      url: "/products",
      headers: auth(adminToken),
      payload: { categoryId: tacos.id, name: "Taco de Tripa", priceCents: 2200, costCents: 900 },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().product.name).toBe("Taco de Tripa");
  });

  it("exige un motivo al cambiar el precio de un producto existente", async () => {
    const products = await app.inject({ method: "GET", url: "/products", headers: auth(adminToken) });
    const pastor = products.json().products.find((p: { name: string }) => p.name === "Taco al Pastor");

    const withoutReason = await app.inject({
      method: "PATCH",
      url: `/products/${pastor.id}`,
      headers: auth(adminToken),
      payload: { priceCents: 2000 },
    });
    expect(withoutReason.statusCode).toBe(400);

    const withReason = await app.inject({
      method: "PATCH",
      url: `/products/${pastor.id}`,
      headers: auth(adminToken),
      payload: { priceCents: 2000, priceChangeReason: "Ajuste por costo de insumos" },
    });
    expect(withReason.statusCode).toBe(200);
    expect(withReason.json().product.priceCents).toBe(2000);
  });

  it("desactivar un producto lo saca de /products, pero sigue visible con includeInactive", async () => {
    const products = await app.inject({ method: "GET", url: "/products", headers: auth(adminToken) });
    const pastor = products.json().products.find((p: { name: string }) => p.name === "Taco al Pastor");

    await app.inject({ method: "PATCH", url: `/products/${pastor.id}`, headers: auth(adminToken), payload: { active: false } });

    const activeOnly = await app.inject({ method: "GET", url: "/products", headers: auth(adminToken) });
    expect(activeOnly.json().products.map((p: { id: string }) => p.id)).not.toContain(pastor.id);

    const withInactive = await app.inject({ method: "GET", url: "/products?includeInactive=1", headers: auth(adminToken) });
    expect(withInactive.json().products.map((p: { id: string }) => p.id)).toContain(pastor.id);
  });
});
