import { ADMIN_TEMP_PASSWORD } from "@tacoos/db";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

describe("auth", () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ dbPath: ":memory:" });
  });

  afterEach(async () => {
    await app.close();
  });

  it("responde /health sin autenticación", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: "ok" });
  });

  it("rechaza login con usuario inexistente con mensaje en español", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { username: "no-existe", password: "algo" },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe("INVALID_CREDENTIALS");
    expect(res.json().error.message).toMatch(/incorrectos/);
  });

  it("inicia sesión con el admin sembrado y exige cambiar la contraseña", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { username: "admin", password: ADMIN_TEMP_PASSWORD },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.user.mustChangePassword).toBe(true);
    expect(body.user.permissions).toContain("products.manage");
    expect(body.accessToken).toBeTruthy();
    expect(body.refreshToken).toBeTruthy();
  });

  it("bloquea la cuenta tras 5 intentos fallidos", async () => {
    for (let i = 0; i < 5; i++) {
      await app.inject({
        method: "POST",
        url: "/auth/login",
        payload: { username: "admin", password: "contraseña-incorrecta" },
      });
    }
    const res = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { username: "admin", password: ADMIN_TEMP_PASSWORD },
    });
    expect(res.statusCode).toBe(423);
    expect(res.json().error.code).toBe("ACCOUNT_LOCKED");
  });

  it("rota el refresh token y el anterior deja de servir", async () => {
    const login = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { username: "admin", password: ADMIN_TEMP_PASSWORD },
    });
    const { refreshToken } = login.json();

    const refreshed = await app.inject({ method: "POST", url: "/auth/refresh", payload: { refreshToken } });
    expect(refreshed.statusCode).toBe(200);

    const reused = await app.inject({ method: "POST", url: "/auth/refresh", payload: { refreshToken } });
    expect(reused.statusCode).toBe(401);
  });

  it("permite cambiar la contraseña y la nueva sirve para iniciar sesión", async () => {
    const login = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { username: "admin", password: ADMIN_TEMP_PASSWORD },
    });
    const { accessToken } = login.json();

    const change = await app.inject({
      method: "POST",
      url: "/auth/change-password",
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        currentPassword: ADMIN_TEMP_PASSWORD,
        newPassword: "NuevaClaveSegura123",
        confirmPassword: "NuevaClaveSegura123",
      },
    });
    expect(change.statusCode).toBe(204);

    const newLogin = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { username: "admin", password: "NuevaClaveSegura123" },
    });
    expect(newLogin.statusCode).toBe(200);
    expect(newLogin.json().user.mustChangePassword).toBe(false);
  });

  it("rechaza una ruta protegida sin token", async () => {
    const res = await app.inject({ method: "GET", url: "/auth/me" });
    expect(res.statusCode).toBe(401);
  });
});
