import { TicketBuilder, type TicketDocument } from "../document.js";

export interface KitchenTicketItemInput {
  qty: number;
  name: string;
  note?: string | null;
}

export interface KitchenTicketInput {
  folio: string;
  /** "Mesa 7" o "Domicilio" — lo que ya resuelve el llamador, igual que en el ticket de venta. */
  contextLabel?: string | null;
  items: KitchenTicketItemInput[];
  sentAt: number;
  charsPerLine?: number;
  cut?: boolean;
}

function formatTime(epochMs: number): string {
  return new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(epochMs));
}

/**
 * Comanda de cocina (§05/§13 — "comanda impresa opcional"): sin precios ni
 * totales, solo lo que se debe preparar. Texto grande porque se lee de
 * lejos, no de cerca como el ticket de venta.
 */
export function buildKitchenTicket(input: KitchenTicketInput): TicketDocument {
  const charsPerLine = input.charsPerLine ?? 42;
  const b = new TicketBuilder(charsPerLine);

  b.center(`ORDEN #${input.folio}`, { bold: true, size: "double" });
  if (input.contextLabel) b.center(input.contextLabel);
  b.line(formatTime(input.sentAt));
  b.rule();

  for (const item of input.items) {
    b.line(`${item.qty}x ${item.name}`, { bold: true, size: "double" });
    if (item.note) b.line(`  ${item.note}`);
  }

  b.feed(2);
  if (input.cut ?? true) b.cut();

  return b.build();
}
