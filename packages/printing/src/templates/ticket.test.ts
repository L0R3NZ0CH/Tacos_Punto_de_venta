import { describe, expect, it } from "vitest";
import { renderText } from "../renderers/text.js";
import { buildSaleTicket, buildTestPage } from "./ticket.js";

describe("buildSaleTicket", () => {
  const base = {
    branch: { name: "Taquería Los Compas", address: "Av. Juárez 122", phone: "555-0100" },
    folio: "A-000381",
    items: [
      { qty: 3, name: "Taco Pastor", lineTotalCents: 5400 },
      { qty: 2, name: "Taco Asada", lineTotalCents: 4000 },
      { qty: 2, name: "Coca-Cola 600", lineTotalCents: 5000 },
    ],
    subtotalCents: 14400,
    discountCents: 0,
    taxCents: 1986,
    totalCents: 14400,
    taxRateBp: 1600,
    payments: [{ method: "cash" as const, amountCents: 14400, tenderedCents: 20000, changeCents: 5600 }],
    closedAt: new Date("2026-08-18T20:43:00-06:00").getTime(),
  };

  it("incluye encabezado, partidas, totales y pie de ticket", () => {
    const text = renderText(buildSaleTicket(base));
    expect(text).toContain("TAQUERÍA LOS COMPAS");
    expect(text).toContain("ORDEN #A-000381");
    expect(text).toContain("$54.00");
    expect(text).toContain("SUBTOTAL");
    expect(text).toContain("$124.14");
    expect(text).toContain("IVA 16%");
    expect(text).toContain("$19.86");
    expect(text).toContain("TOTAL");
    expect(text).toContain("PAGO: EFECTIVO");
    expect(text).toContain("RECIBIDO");
    expect(text).toContain("CAMBIO");
    expect(text).toContain("¡GRACIAS POR SU COMPRA!");
  });

  it("agrega la nota de una partida en su propia línea", () => {
    const text = renderText(
      buildSaleTicket({ ...base, items: [{ ...base.items[0]!, note: "sin cebolla" }] }),
    );
    expect(text).toContain("sin cebolla");
  });

  it("muestra el descuento solo cuando existe", () => {
    const sinDescuento = renderText(buildSaleTicket(base));
    expect(sinDescuento).not.toContain("DESCUENTO");

    const conDescuento = renderText(buildSaleTicket({ ...base, discountCents: 1000 }));
    expect(conDescuento).toContain("DESCUENTO");
  });
});

describe("buildTestPage", () => {
  it("reporta el ancho configurado", () => {
    const text = renderText(buildTestPage(32));
    expect(text).toContain("Ancho: 32 caracteres");
  });
});
