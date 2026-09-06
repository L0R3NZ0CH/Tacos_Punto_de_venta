import { describe, expect, it } from "vitest";
import { renderText } from "../renderers/text.js";
import { buildKitchenTicket } from "./kitchen.js";

describe("buildKitchenTicket", () => {
  it("incluye folio, contexto, hora y partidas sin precios", () => {
    const text = renderText(
      buildKitchenTicket({
        folio: "A-000381",
        contextLabel: "Mesa 7",
        items: [
          { qty: 3, name: "Taco Pastor", note: "sin cebolla" },
          { qty: 2, name: "Taco Asada" },
        ],
        sentAt: new Date("2026-08-18T20:43:00-06:00").getTime(),
      }),
    );
    expect(text).toContain("ORDEN #A-000381");
    expect(text).toContain("Mesa 7");
    expect(text).toContain("3x Taco Pastor");
    expect(text).toContain("sin cebolla");
    expect(text).toContain("2x Taco Asada");
    expect(text).not.toContain("$");
  });

  it("omite el contexto cuando no se da (venta rápida de mostrador)", () => {
    const text = renderText(buildKitchenTicket({ folio: "A-000001", items: [{ qty: 1, name: "Agua" }], sentAt: Date.now() }));
    expect(text).toContain("ORDEN #A-000001");
    expect(text).not.toContain("Mesa");
  });
});
