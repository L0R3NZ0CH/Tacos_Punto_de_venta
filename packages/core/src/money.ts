/**
 * Todo el dinero se representa como enteros de centavos (nunca float).
 * Un taco de $18.00 es la constante 1800, no 18.0.
 */
export type Cents = number;

export function pesosToCents(pesos: number): Cents {
  return Math.round(pesos * 100);
}

export function centsToPesos(cents: Cents): number {
  return cents / 100;
}

export function formatMXN(cents: Cents): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  const pesos = Math.floor(abs / 100);
  const centavos = abs % 100;
  const withThousands = pesos.toLocaleString("es-MX");
  return `${sign}$${withThousands}.${String(centavos).padStart(2, "0")}`;
}

export function add(...amounts: Cents[]): Cents {
  return amounts.reduce((total, amount) => total + amount, 0);
}

export function subtract(a: Cents, b: Cents): Cents {
  return a - b;
}

export function multiplyByQty(unitCents: Cents, qty: number): Cents {
  return Math.round(unitCents * qty);
}

/** basisPoints: 1600 = 16%. Redondeo half-up sobre centavos. */
export function percentageOf(cents: Cents, basisPoints: number): Cents {
  return Math.round((cents * basisPoints) / 10000);
}

/**
 * Dado un total que YA incluye impuesto a `basisPoints`, separa base e impuesto.
 * Ej: total=$144.00, 1600bp → base=$124.14, tax=$19.86 (con redondeo, base+tax=total siempre).
 */
export function splitTaxInclusive(
  totalCents: Cents,
  basisPoints: number,
): { baseCents: Cents; taxCents: Cents } {
  if (basisPoints === 0) return { baseCents: totalCents, taxCents: 0 };
  const baseCents = Math.round((totalCents * 10000) / (10000 + basisPoints));
  const taxCents = totalCents - baseCents;
  return { baseCents, taxCents };
}

/**
 * Reparte `totalCents` entre partidas según `weights` (p. ej. el subtotal de cada
 * renglón) sin perder ni un centavo. Método de mayor residuo: el resto se asigna
 * a las partidas con mayor fracción perdida, y en empate a la primera.
 */
export function allocate(totalCents: Cents, weights: number[]): Cents[] {
  if (weights.length === 0) return [];
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weightSum <= 0) {
    const shares = new Array(weights.length).fill(0);
    shares[0] = totalCents;
    return shares;
  }

  const raw = weights.map((w) => (totalCents * w) / weightSum);
  const floors = raw.map((r) => Math.floor(r));
  let remainder = totalCents - floors.reduce((a, b) => a + b, 0);

  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);

  const result = [...floors];
  for (let k = 0; k < order.length && remainder > 0; k++) {
    const idx = order[k]!.i;
    result[idx] = (result[idx] ?? 0) + 1;
    remainder--;
  }
  return result;
}

export function isNegative(cents: Cents): boolean {
  return cents < 0;
}

export function clampNonNegative(cents: Cents): Cents {
  return cents < 0 ? 0 : cents;
}
