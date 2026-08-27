import { type Cents, add, allocate, clampNonNegative, multiplyByQty, splitTaxInclusive } from "./money.js";

export interface OrderLineModifierInput {
  priceDeltaCents: Cents;
  qty: number;
}

export interface OrderLineInput {
  /** Precio unitario del producto tal como está configurado (incluye IVA si taxIncluded). */
  unitPriceCents: Cents;
  qty: number;
  modifiers?: OrderLineModifierInput[];
  taxRateBp: number;
  taxIncluded: boolean;
}

export interface OrderLineTotals {
  /** Precio unitario + extras, antes de multiplicar por cantidad. */
  unitTotalCents: Cents;
  /** unitTotalCents * qty, con impuesto incluido si aplica. */
  grossCents: Cents;
  baseCents: Cents;
  taxCents: Cents;
}

export function computeLineTotals(line: OrderLineInput): OrderLineTotals {
  const modifiersCents = (line.modifiers ?? []).reduce(
    (sum, m) => add(sum, multiplyByQty(m.priceDeltaCents, m.qty)),
    0,
  );
  const unitTotalCents = add(line.unitPriceCents, modifiersCents);
  const grossCents = multiplyByQty(unitTotalCents, line.qty);

  if (line.taxIncluded) {
    const { baseCents, taxCents } = splitTaxInclusive(grossCents, line.taxRateBp);
    return { unitTotalCents, grossCents, baseCents, taxCents };
  }

  const taxCents = Math.round((grossCents * line.taxRateBp) / 10000);
  return { unitTotalCents, grossCents, baseCents: grossCents, taxCents };
}

export type DiscountInput =
  | { kind: "percentage"; basisPoints: number }
  | { kind: "fixed"; amountCents: Cents };

export interface OrderTotals {
  subtotalCents: Cents; // suma de grossCents de cada línea, antes de descuento
  discountCents: Cents;
  taxCents: Cents; // impuesto ya neto del efecto del descuento
  totalCents: Cents; // lo que efectivamente se cobra
  lineDiscounts: Cents[]; // reparto del descuento por línea, mismo orden que `lines`
}

export function computeOrderTotals(lines: OrderLineInput[], discount?: DiscountInput): OrderTotals {
  const lineTotals = lines.map(computeLineTotals);
  const subtotalCents = lineTotals.reduce((sum, l) => add(sum, l.grossCents), 0);

  const discountCents = clampNonNegative(
    Math.min(subtotalCents, resolveDiscountCents(discount, subtotalCents)),
  );

  const lineDiscounts =
    discountCents === 0
      ? lines.map(() => 0)
      : allocate(
          discountCents,
          lineTotals.map((l) => l.grossCents),
        );

  const taxCents = lineTotals.reduce((sum, l, i) => {
    if (l.grossCents === 0) return sum;
    const discountShare = lineDiscounts[i] ?? 0;
    const taxShare = Math.round((l.taxCents * (l.grossCents - discountShare)) / l.grossCents);
    return add(sum, taxShare);
  }, 0);

  const totalCents = subtotalCents - discountCents;

  return { subtotalCents, discountCents, taxCents, totalCents, lineDiscounts };
}

function resolveDiscountCents(discount: DiscountInput | undefined, subtotalCents: Cents): Cents {
  if (!discount) return 0;
  if (discount.kind === "fixed") return discount.amountCents;
  return Math.round((subtotalCents * discount.basisPoints) / 10000);
}

export function computeChange(totalCents: Cents, tenderedCents: Cents): Cents {
  return tenderedCents - totalCents;
}
