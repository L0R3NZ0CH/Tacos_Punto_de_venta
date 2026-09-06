import { describe, expect, it } from "vitest";
import { TicketBuilder } from "./document.js";
import { renderText } from "./renderers/text.js";

describe("TicketBuilder + renderText", () => {
  it("alinea líneas centradas y a la derecha dentro del ancho", () => {
    const doc = new TicketBuilder(20).center("HOLA").line("der", { align: "right" }).build();
    const lines = renderText(doc).split("\n");
    expect(lines[0]).toBe("        HOLA        ");
    expect(lines[0]).toHaveLength(20);
    expect(lines[1]).toBe("                 der");
  });

  it("justifica row con espacio entre izquierda y derecha", () => {
    const doc = new TicketBuilder(20).row("Taco", "$18.00").build();
    const [line] = renderText(doc).split("\n");
    expect(line).toBe("Taco          $18.00");
  });

  it("dibuja una regla del ancho completo", () => {
    const doc = new TicketBuilder(10).rule().build();
    expect(renderText(doc)).toBe("----------");
  });

  it("envuelve texto que excede el ancho en varias líneas", () => {
    const doc = new TicketBuilder(10).line("una linea muy larga que no cabe").build();
    const lines = renderText(doc).split("\n");
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(10);
  });

  it("cut y drawer no producen texto visible en la vista previa", () => {
    const doc = new TicketBuilder(10).line("x").cut().drawer().build();
    expect(renderText(doc)).toBe("x");
  });
});
