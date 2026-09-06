import { formatMXN } from "@tacoos/core";
import { TicketBuilder, type TicketDocument } from "../document.js";

export interface TicketBranchInfo {
  name: string;
  address?: string | null;
  phone?: string | null;
}

export interface TicketItemInput {
  qty: number;
  name: string;
  lineTotalCents: number;
  note?: string | null;
}

export type TicketPaymentMethod = "cash" | "card" | "transfer" | "other";

export interface TicketPaymentInput {
  method: TicketPaymentMethod;
  amountCents: number;
  tenderedCents?: number | null;
  changeCents?: number | null;
}

const PAYMENT_LABELS: Record<TicketPaymentMethod, string> = {
  cash: "EFECTIVO",
  card: "TARJETA",
  transfer: "TRANSFERENCIA",
  other: "OTRO",
};

export interface SaleTicketInput {
  branch: TicketBranchInfo;
  folio: string;
  items: TicketItemInput[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  taxRateBp: number;
  payments: TicketPaymentInput[];
  tableLabel?: string | null;
  attendedBy?: string | null;
  closedAt: number;
  charsPerLine?: number;
  /** Abre el cajón antes de cortar (§10 — solo si la impresora lo tiene configurado y se cobró en efectivo). */
  openDrawer?: boolean;
  /** Corta el papel al final (§10 — configurable por impresora). Por defecto sí. */
  cut?: boolean;
}

function formatDate(epochMs: number): string {
  const d = new Date(epochMs);
  const parts = new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")}/${get("month")}/${get("year")} ${get("hour")}:${get("minute")}`;
}

/** Construye el ticket de una venta cobrada, con el formato confirmado en §10. */
export function buildSaleTicket(input: SaleTicketInput): TicketDocument {
  const charsPerLine = input.charsPerLine ?? 42;
  const b = new TicketBuilder(charsPerLine);

  b.center(input.branch.name.toUpperCase(), { bold: true });
  if (input.branch.address) b.center(input.branch.address);
  if (input.branch.phone) b.center(`Tel. ${input.branch.phone}`);
  b.feed(1);

  b.line(`ORDEN #${input.folio}`);
  b.rule();
  for (const item of input.items) {
    b.row(`${item.qty}x ${item.name}`, formatMXN(item.lineTotalCents));
    if (item.note) b.line(` ${item.note}`);
  }
  b.rule();

  const baseCents = input.totalCents - input.taxCents;
  b.row("SUBTOTAL", formatMXN(baseCents));
  if (input.discountCents > 0) b.row("DESCUENTO", `-${formatMXN(input.discountCents)}`);
  b.row(`IVA ${(input.taxRateBp / 100).toFixed(0)}%`, formatMXN(input.taxCents));
  b.row("TOTAL", formatMXN(input.totalCents), { bold: true });
  b.feed(1);

  for (const payment of input.payments) {
    b.line(`PAGO: ${PAYMENT_LABELS[payment.method]}`);
    if (payment.tenderedCents != null) b.row("RECIBIDO", formatMXN(payment.tenderedCents));
    if (payment.changeCents != null && payment.changeCents > 0) b.row("CAMBIO", formatMXN(payment.changeCents));
  }
  b.feed(1);

  const attendedLine = [input.tableLabel, input.attendedBy ? `Atendió: ${input.attendedBy}` : null].filter(Boolean).join(" ");
  if (attendedLine) b.line(attendedLine);
  b.line(formatDate(input.closedAt));
  b.feed(1);

  b.center("¡GRACIAS POR SU COMPRA!");
  b.center("Factura en 72 horas");
  b.center("con este folio");
  b.feed(2);

  if (input.openDrawer) b.drawer();
  if (input.cut ?? true) b.cut();

  return b.build();
}

/** Página de prueba (§10 — Configuración de impresora): un estilo por línea y el ancho real. */
export function buildTestPage(charsPerLine = 42): TicketDocument {
  const b = new TicketBuilder(charsPerLine);
  b.center("TACOOS — PÁGINA DE PRUEBA", { bold: true });
  b.feed(1);
  b.line("Texto normal, alineado a la izquierda");
  b.line("Texto en negrita", { bold: true });
  b.center("Texto centrado");
  b.line("Texto a la derecha", { align: "right" });
  b.line("Texto grande", { size: "double" });
  b.rule();
  b.row("Producto de ejemplo", formatMXN(1800));
  b.rule();
  b.line(`Ancho: ${charsPerLine} caracteres`);
  b.line("Acentos: áéíóú ñÑ ¿? ¡!");
  b.feed(2);
  b.cut();
  return b.build();
}
