import { describe, expect, it } from "vitest";
import { computeChange, computeLineTotals, computeOrderTotals } from "./pricing.js";

const TACO_PASTOR = { unitPriceCents: 1800, taxRateBp: 1600, taxIncluded: true };

describe("computeLineTotals", () => {
  it("calcula 3 tacos pastor con IVA incluido", () => {
    const t = computeLineTotals({ ...TACO_PASTOR, qty: 3 });
    expect(t.grossCents).toBe(5400);
    expect(t.baseCents + t.taxCents).toBe(5400);
  });

  it("suma el extra de queso al precio unitario antes de multiplicar", () => {
    const t = computeLineTotals({
      ...TACO_PASTOR,
      qty: 2,
      modifiers: [{ priceDeltaCents: 1000, qty: 1 }], // +$10 queso
    });
    expect(t.unitTotalCents).toBe(2800);
    expect(t.grossCents).toBe(5600);
  });
});

describe("computeOrderTotals", () => {
  it("reproduce el ejemplo del ticket: 3 pastor + 2 asada + 2 coca = $144", () => {
    const totals = computeOrderTotals([
      { unitPriceCents: 1800, qty: 3, taxRateBp: 1600, taxIncluded: true }, // $54
      { unitPriceCents: 2000, qty: 2, taxRateBp: 1600, taxIncluded: true }, // $40
      { unitPriceCents: 2500, qty: 2, taxRateBp: 1600, taxIncluded: true }, // $50
    ]);
    expect(totals.subtotalCents).toBe(14400);
    expect(totals.totalCents).toBe(14400);
    expect(totals.discountCents).toBe(0);
  });

  it("aplica un descuento porcentual repartido entre líneas sin perder centavos", () => {
    const lines = [
      { unitPriceCents: 1800, qty: 3, taxRateBp: 1600, taxIncluded: true },
      { unitPriceCents: 2000, qty: 2, taxRateBp: 1600, taxIncluded: true },
      { unitPriceCents: 2500, qty: 2, taxRateBp: 1600, taxIncluded: true },
    ];
    const totals = computeOrderTotals(lines, { kind: "percentage", basisPoints: 1000 }); // 10%
    expect(totals.discountCents).toBe(1440);
    expect(totals.totalCents).toBe(12960);
    expect(totals.lineDiscounts.reduce((a, b) => a + b, 0)).toBe(totals.discountCents);
  });

  it("un descuento fijo mayor al subtotal nunca deja el total en negativo", () => {
    const totals = computeOrderTotals(
      [{ unitPriceCents: 1000, qty: 1, taxRateBp: 1600, taxIncluded: true }],
      { kind: "fixed", amountCents: 5000 },
    );
    expect(totals.totalCents).toBe(0);
    expect(totals.discountCents).toBe(1000);
  });

  it("una orden vacía no falla y todo queda en cero", () => {
    const totals = computeOrderTotals([]);
    expect(totals).toEqual({
      subtotalCents: 0,
      discountCents: 0,
      taxCents: 0,
      totalCents: 0,
      lineDiscounts: [],
    });
  });
});

describe("computeChange", () => {
  it("calcula el cambio del ejemplo del documento: total $144, recibido $200", () => {
    expect(computeChange(14400, 20000)).toBe(5600);
  });

  it("pago exacto da cambio cero", () => {
    expect(computeChange(14400, 14400)).toBe(0);
  });
});
