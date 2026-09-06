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

describe("administración de usuarios y roles", () => {
  let app: FastifyInstance;
  let adminToken: string;

  beforeEach(async () => {
    app = await buildApp({ dbPath: ":memory:" });
    adminToken = await login(app);
  });

  afterEach(async () => {
    await app.close();
  });

  async function trabajadorRoleId(): Promise<string> {
    const res = await app.inject({ method: "GET", url: "/roles", headers: auth(adminToken) });
    const role = res.json().roles.find((r: { key: string }) => r.key === "trabajador");
    return role.id;
  }

  it("lista los dos roles sembrados con sus permisos", async () => {
    const res = await app.inject({ method: "GET", url: "/roles", headers: auth(adminToken) });
    expect(res.statusCode).toBe(200);
    const keys = res.json().roles.map((r: { key: string }) => r.key).sort();
    expect(keys).toEqual(["admin", "trabajador"]);

    const trabajador = res.json().roles.find((r: { key: string }) => r.key === "trabajador");
    expect(trabajador.permissionKeys).toEqual(expect.arrayContaining(["orders.create", "orders.pay", "kitchen.view"]));
  });

  it("crea un usuario nuevo con contraseña temporal obligatoria a cambiar", async () => {
    const roleId = await trabajadorRoleId();
    const created = await app.inject({
      method: "POST",
      url: "/users",
      headers: auth(adminToken),
      payload: { username: "carlos", fullName: "Carlos Pérez", password: "ClaveTemporal123", roleId },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().user.mustChangePassword).toBe(true);

    const loginRes = await app.inject({ method: "POST", url: "/auth/login", payload: { username: "carlos", password: "ClaveTemporal123" } });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.json().user.mustChangePassword).toBe(true);
  });

  it("rechaza un nombre de usuario duplicado", async () => {
    const roleId = await trabajadorRoleId();
    await app.inject({
      method: "POST",
      url: "/users",
      headers: auth(adminToken),
      payload: { username: "carlos", fullName: "Carlos", password: "ClaveTemporal123", roleId },
    });
    const duplicate = await app.inject({
      method: "POST",
      url: "/users",
      headers: auth(adminToken),
      payload: { username: "carlos", fullName: "Otro Carlos", password: "ClaveTemporal123", roleId },
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error.code).toBe("USERNAME_TAKEN");
  });

  it("un trabajador no puede administrar usuarios", async () => {
    const roleId = await trabajadorRoleId();
    await app.inject({
      method: "POST",
      url: "/users",
      headers: auth(adminToken),
      payload: { username: "carlos", fullName: "Carlos", password: "ClaveTemporal123", roleId },
    });
    const workerToken = await login(app, "carlos", "ClaveTemporal123");

    const res = await app.inject({ method: "GET", url: "/users", headers: auth(workerToken) });
    expect(res.statusCode).toBe(403);
  });

  it("desactivar un usuario revoca sus sesiones y le impide iniciar sesión de nuevo", async () => {
    const roleId = await trabajadorRoleId();
    const created = await app.inject({
      method: "POST",
      url: "/users",
      headers: auth(adminToken),
      payload: { username: "carlos", fullName: "Carlos", password: "ClaveTemporal123", roleId },
    });
    const userId = created.json().user.id;
    const workerLogin = await app.inject({ method: "POST", url: "/auth/login", payload: { username: "carlos", password: "ClaveTemporal123" } });
    const refreshToken = workerLogin.json().refreshToken;

    const deactivate = await app.inject({ method: "PATCH", url: `/users/${userId}`, headers: auth(adminToken), payload: { active: false } });
    expect(deactivate.statusCode).toBe(200);
    expect(deactivate.json().user.active).toBe(false);

    const relogin = await app.inject({ method: "POST", url: "/auth/login", payload: { username: "carlos", password: "ClaveTemporal123" } });
    expect(relogin.statusCode).toBe(401);

    const refresh = await app.inject({ method: "POST", url: "/auth/refresh", payload: { refreshToken } });
    expect(refresh.statusCode).toBe(401);
  });

  it("un administrador no puede desactivar su propia cuenta", async () => {
    const meRes = await app.inject({ method: "GET", url: "/auth/me", headers: auth(adminToken) });
    const myId = meRes.json().user.sub;
    const res = await app.inject({ method: "PATCH", url: `/users/${myId}`, headers: auth(adminToken), payload: { active: false } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("CANNOT_DEACTIVATE_SELF");
  });

  it("restablece la contraseña de un usuario y revoca sus sesiones", async () => {
    const roleId = await trabajadorRoleId();
    const created = await app.inject({
      method: "POST",
      url: "/users",
      headers: auth(adminToken),
      payload: { username: "carlos", fullName: "Carlos", password: "ClaveVieja123", roleId },
    });
    const userId = created.json().user.id;

    const reset = await app.inject({
      method: "POST",
      url: `/users/${userId}/reset-password`,
      headers: auth(adminToken),
      payload: { newPassword: "ClaveNueva456" },
    });
    expect(reset.statusCode).toBe(204);

    const oldLogin = await app.inject({ method: "POST", url: "/auth/login", payload: { username: "carlos", password: "ClaveVieja123" } });
    expect(oldLogin.statusCode).toBe(401);

    const newLogin = await app.inject({ method: "POST", url: "/auth/login", payload: { username: "carlos", password: "ClaveNueva456" } });
    expect(newLogin.statusCode).toBe(200);
    expect(newLogin.json().user.mustChangePassword).toBe(true);
  });

  it("crea un rol nuevo y le asigna permisos", async () => {
    const createRole = await app.inject({
      method: "POST",
      url: "/roles",
      headers: auth(adminToken),
      payload: { key: "supervisor", name: "Supervisor" },
    });
    expect(createRole.statusCode).toBe(201);
    const roleId = createRole.json().role.id;

    const setPermissions = await app.inject({
      method: "PATCH",
      url: `/roles/${roleId}/permissions`,
      headers: auth(adminToken),
      payload: { permissionKeys: ["orders.create", "orders.pay", "sales.discount", "orders.cancel"] },
    });
    expect(setPermissions.statusCode).toBe(200);
    expect(setPermissions.json().role.permissionKeys.sort()).toEqual(["orders.cancel", "orders.create", "orders.pay", "sales.discount"].sort());

    const created = await app.inject({
      method: "POST",
      url: "/users",
      headers: auth(adminToken),
      payload: { username: "sup", fullName: "Supervisora", password: "ClaveTemporal123", roleId },
    });
    const supToken = await login(app, "sup", "ClaveTemporal123");
    const me = await app.inject({ method: "GET", url: "/auth/me", headers: auth(supToken) });
    expect(me.json().user.permissions).toEqual(expect.arrayContaining(["sales.discount", "orders.cancel"]));
    expect(created.statusCode).toBe(201);
  });

  it("ignora claves de permiso desconocidas al asignarlas a un rol", async () => {
    const createRole = await app.inject({
      method: "POST",
      url: "/roles",
      headers: auth(adminToken),
      payload: { key: "temporal", name: "Temporal" },
    });
    const roleId = createRole.json().role.id;

    const res = await app.inject({
      method: "PATCH",
      url: `/roles/${roleId}/permissions`,
      headers: auth(adminToken),
      payload: { permissionKeys: ["orders.create", "esto.no.existe"] },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().role.permissionKeys).toEqual(["orders.create"]);
  });
});
