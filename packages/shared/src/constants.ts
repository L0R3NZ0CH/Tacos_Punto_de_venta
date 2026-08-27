/** Valores por defecto de una sucursal nueva. Todo es configurable después (§38). */
export const DEFAULTS = {
  taxRateBp: 1600, // IVA 16%
  taxIncluded: true, // confirmado con el cliente: precios de mostrador con IVA incluido
  businessDayCutoffMin: 5 * 60, // corte de día a las 5:00 AM, confirmado con el cliente
  currency: "MXN",
  locale: "es-MX",
  serverPort: 4100,
} as const;

export const PRINT_PAPER_WIDTHS = {
  mm58: { chars: 32, mm: 58 },
  mm80: { chars: 42, mm: 80 },
} as const;
export type PrintPaperWidth = keyof typeof PRINT_PAPER_WIDTHS;
