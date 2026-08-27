import { describe, expect, it } from "vitest";
import {
  allocate,
  centsToPesos,
  formatMXN,
  multiplyByQty,
  percentageOf,
  pesosToCents,
  splitTaxInclusive,
} from "./money.js";

const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);

describe("pesosToCents / centsToPesos", () => {
  it("convierte sin arrastrar error de punto flotante", () => {
    expect(pesosToCents(18)).toBe(1800);
    expect(pesosToCents(7.2)).toBe(720);
    expect(centsToPesos(1800)).toBe(18);
  });
});

describe("formatMXN", () => {
  it("formatea con separador de miles y dos decimales", () => {
    expect(formatMXN(1800)).toBe("$18.00");
    expect(formatMXN(144000)).toBe("$1,440.00");
    expect(formatMXN(0)).toBe("$0.00");
  });

  it("formatea negativos para reembolsos", () => {
    expect(formatMXN(-1500)).toBe("-$15.00");
  });
});

describe("multiplyByQty", () => {
  it("calcula 3 tacos a $18.00", () => {
    expect(multiplyByQty(1800, 3)).toBe(5400);
  });
});

describe("percentageOf", () => {
  it("calcula 16% de IVA sobre una base", () => {
    expect(percentageOf(10000, 1600)).toBe(1600);
  });
});

describe("splitTaxInclusive", () => {
  it("separa base e impuesto de un total que incluye IVA 16%, sin perder centavos", () => {
    const { baseCents, taxCents } = splitTaxInclusive(14400, 1600);
    expect(baseCents + taxCents).toBe(14400);
    expect(baseCents).toBe(12414);
    expect(taxCents).toBe(1986);
  });

  it("con tasa 0% devuelve el total como base", () => {
    expect(splitTaxInclusive(5000, 0)).toEqual({ baseCents: 5000, taxCents: 0 });
  });
});

describe("allocate", () => {
  it("reparte un total exacto sin perder ni sobrar centavos", () => {
    const shares = allocate(100, [1, 1, 1]);
    expect(sum(shares)).toBe(100);
    expect(shares).toEqual([34, 33, 33]);
  });

  it("reparte un descuento proporcional al subtotal de cada renglón", () => {
    // Orden de $144: 3 Pastor ($54), 2 Asada ($40), 2 Coca ($50) — descuento de $10.
    const shares = allocate(1000, [5400, 4000, 5000]);
    expect(sum(shares)).toBe(1000);
  });

  it("asigna todo a la primera partida cuando los pesos son cero", () => {
    expect(allocate(500, [0, 0])).toEqual([500, 0]);
  });

  it("devuelve arreglo vacío si no hay partidas", () => {
    expect(allocate(500, [])).toEqual([]);
  });
});
