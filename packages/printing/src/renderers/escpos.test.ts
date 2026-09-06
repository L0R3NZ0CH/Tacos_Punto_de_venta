import { describe, expect, it } from "vitest";
import { TicketBuilder } from "../document.js";
import { renderEscPos } from "./escpos.js";

describe("renderEscPos", () => {
  it("inicializa la impresora y selecciona CP858 al inicio", () => {
    const doc = new TicketBuilder(42).line("x").build();
    const bytes = renderEscPos(doc);
    expect([...bytes.subarray(0, 2)]).toEqual([0x1b, 0x40]); // ESC @
    expect([...bytes.subarray(2, 5)]).toEqual([0x1b, 0x74, 19]); // ESC t 19 (PC858)
  });

  it("emite GS V 66 0 para el corte", () => {
    const doc = new TicketBuilder(42).cut().build();
    const bytes = renderEscPos(doc);
    expect(bytes.includes(Buffer.from([0x1d, 0x56, 66, 0]))).toBe(true);
  });

  it("emite ESC p 0 25 250 para el cajón", () => {
    const doc = new TicketBuilder(42).drawer().build();
    const bytes = renderEscPos(doc);
    expect(bytes.includes(Buffer.from([0x1b, 0x70, 0, 25, 250]))).toBe(true);
  });

  it("codifica ñ y acentos en CP858", () => {
    const doc = new TicketBuilder(42).line("Atendió: Ñoño").build();
    const bytes = renderEscPos(doc);
    expect(bytes.includes(0xa2)).toBe(true); // ó
    expect(bytes.includes(0xa5)).toBe(true); // Ñ
  });

  it("activa negrita (ESC E 1) y la apaga después de la línea", () => {
    const doc = new TicketBuilder(42).line("fuerte", { bold: true }).build();
    const bytes = renderEscPos(doc);
    expect(bytes.includes(Buffer.from([0x1b, 0x45, 1]))).toBe(true);
    expect(bytes.includes(Buffer.from([0x1b, 0x45, 0]))).toBe(true);
  });
});
