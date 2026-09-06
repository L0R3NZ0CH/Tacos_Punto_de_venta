import {
  buildKitchenTicket,
  buildSaleTicket,
  buildTestPage,
  printOverNetwork,
  printOverSerial,
  printRawWindows,
  renderEscPos,
  renderText,
  type TicketDocument,
} from "@tacoos/printing";
import { PRINT_PAPER_WIDTHS } from "@tacoos/shared";
import { schema, type TacoDb } from "@tacoos/db";
import type { PrinterCreateInput, PrinterUpdateInput } from "@tacoos/shared";
import { generateId } from "@tacoos/shared";
import { and, eq } from "drizzle-orm";
import { notFound } from "../../lib/errors.js";

type PrinterRow = typeof schema.printers.$inferSelect;

function charsPerLineFor(input: { paperWidth: PrinterRow["paperWidth"]; charsPerLine?: number | null }): number {
  return input.charsPerLine ?? PRINT_PAPER_WIDTHS[input.paperWidth].chars;
}

export async function listPrinters(db: TacoDb, branchId: string): Promise<PrinterRow[]> {
  return db.select().from(schema.printers).where(eq(schema.printers.branchId, branchId));
}

export async function getPrinter(db: TacoDb, id: string): Promise<PrinterRow> {
  const rows = await db.select().from(schema.printers).where(eq(schema.printers.id, id)).limit(1);
  const printer = rows[0];
  if (!printer) throw notFound("impresora");
  return printer;
}

async function clearDefaultForRole(db: TacoDb, branchId: string, role: PrinterRow["role"]): Promise<void> {
  await db
    .update(schema.printers)
    .set({ isDefault: false })
    .where(and(eq(schema.printers.branchId, branchId), eq(schema.printers.role, role)));
}

export async function createPrinter(db: TacoDb, branchId: string, input: PrinterCreateInput): Promise<PrinterRow> {
  if (input.isDefault) await clearDefaultForRole(db, branchId, input.role);

  const id = generateId();
  await db.insert(schema.printers).values({
    id,
    branchId,
    name: input.name,
    driver: input.driver,
    target: input.target,
    paperWidth: input.paperWidth,
    role: input.role,
    charsPerLine: charsPerLineFor(input),
    cut: input.cut,
    drawerPulse: input.drawerPulse,
    isDefault: input.isDefault,
  });
  return getPrinter(db, id);
}

export async function updatePrinter(db: TacoDb, id: string, input: PrinterUpdateInput): Promise<PrinterRow> {
  const existing = await getPrinter(db, id);
  const role = input.role ?? existing.role;
  if (input.isDefault) await clearDefaultForRole(db, existing.branchId, role);

  await db
    .update(schema.printers)
    .set({
      name: input.name ?? existing.name,
      driver: input.driver ?? existing.driver,
      target: input.target ?? existing.target,
      paperWidth: input.paperWidth ?? existing.paperWidth,
      role,
      charsPerLine: input.charsPerLine ?? (input.paperWidth ? charsPerLineFor({ paperWidth: input.paperWidth }) : existing.charsPerLine),
      cut: input.cut ?? existing.cut,
      drawerPulse: input.drawerPulse ?? existing.drawerPulse,
      isDefault: input.isDefault ?? existing.isDefault,
    })
    .where(eq(schema.printers.id, id));
  return getPrinter(db, id);
}

export async function deletePrinter(db: TacoDb, id: string): Promise<void> {
  await getPrinter(db, id);
  await db.delete(schema.printers).where(eq(schema.printers.id, id));
}

export async function findDefaultPrinter(db: TacoDb, branchId: string, role: PrinterRow["role"]): Promise<PrinterRow | undefined> {
  const rows = await db
    .select()
    .from(schema.printers)
    .where(and(eq(schema.printers.branchId, branchId), eq(schema.printers.role, role), eq(schema.printers.isDefault, true)))
    .limit(1);
  return rows[0];
}

export interface DispatchResult {
  printed: boolean;
  error?: string;
}

/**
 * Manda un TicketDocument ya renderizado al driver de la impresora y deja
 * constancia en `print_jobs` (§07: la venta nunca se detiene por esto — un
 * fallo de impresión no debe reventar la petición que lo dispara).
 */
export async function dispatchPrintJob(db: TacoDb, printer: PrinterRow, doc: TicketDocument, kind: string): Promise<DispatchResult> {
  const jobId = generateId();
  const buffer = renderEscPos(doc);

  await db.insert(schema.printJobs).values({
    id: jobId,
    printerId: printer.id,
    kind,
    payloadJson: JSON.stringify({ preview: renderText(doc) }),
    status: "pending",
  });

  try {
    switch (printer.driver) {
      case "network":
        await printOverNetwork(printer.target, buffer);
        break;
      case "windows_raw":
        await printRawWindows(printer.target, buffer);
        break;
      case "serial":
        await printOverSerial(printer.target, buffer);
        break;
      case "pdf":
        // Sin impresora física: el job queda registrado con su vista previa, nada más que enviar.
        break;
    }

    await db
      .update(schema.printJobs)
      .set({ status: "printed", printedAt: Date.now(), attempts: 1 })
      .where(eq(schema.printJobs.id, jobId));
    return { printed: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido al imprimir.";
    await db.update(schema.printJobs).set({ status: "error", error: message, attempts: 1 }).where(eq(schema.printJobs.id, jobId));
    return { printed: false, error: message };
  }
}

export async function previewTestPage(paperWidth: PrinterRow["paperWidth"], charsPerLine?: number): Promise<string> {
  const width = charsPerLine ?? PRINT_PAPER_WIDTHS[paperWidth].chars;
  return renderText(buildTestPage(width));
}

export async function testPrinter(db: TacoDb, printerId: string): Promise<DispatchResult> {
  const printer = await getPrinter(db, printerId);
  const doc = buildTestPage(charsPerLineFor(printer));
  return dispatchPrintJob(db, printer, doc, "test_page");
}

interface OrderForTicket {
  branchId: string;
  folio: string;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  items: { qty: number; nameSnapshot: string; lineTotalCents: number; discountCents: number; note: string | null }[];
  payments: { method: "cash" | "card" | "transfer" | "other"; amountCents: number; tenderedCents: number | null; changeCents: number | null }[];
}

/**
 * Encola e imprime el ticket de una orden ya cobrada en la impresora
 * predeterminada de rol "ticket" de la sucursal. Si no hay ninguna
 * configurada, no hace nada — configurar una impresora es opcional, no
 * bloquea la venta (§10 flujo de Configuración de impresora).
 */
export async function printOrderTicket(
  db: TacoDb,
  order: OrderForTicket,
  extra: { tableLabel?: string; attendedBy?: string } = {},
): Promise<DispatchResult | null> {
  const printer = await findDefaultPrinter(db, order.branchId, "ticket");
  if (!printer) return null;

  const branchRows = await db.select().from(schema.branches).where(eq(schema.branches.id, order.branchId)).limit(1);
  const branch = branchRows[0];
  if (!branch) return null;

  const hasCash = order.payments.some((p) => p.method === "cash");
  const doc = buildSaleTicket({
    branch: { name: branch.name, address: branch.address, phone: branch.phone },
    folio: order.folio,
    items: order.items.map((item) => ({
      qty: item.qty,
      name: item.nameSnapshot,
      lineTotalCents: item.lineTotalCents - item.discountCents,
      note: item.note,
    })),
    subtotalCents: order.subtotalCents,
    discountCents: order.discountCents,
    taxCents: order.taxCents,
    totalCents: order.totalCents,
    taxRateBp: 1600,
    payments: order.payments,
    tableLabel: extra.tableLabel,
    attendedBy: extra.attendedBy,
    closedAt: Date.now(),
    charsPerLine: charsPerLineFor(printer),
    openDrawer: printer.drawerPulse && hasCash,
    cut: printer.cut,
  });

  return dispatchPrintJob(db, printer, doc, "ticket");
}

interface KitchenTicketRequest {
  branchId: string;
  folio: string;
  contextLabel?: string;
  items: { qty: number; nameSnapshot: string; note: string | null }[];
  sentAt: number;
}

/**
 * Comanda de cocina (§05/§13 — "comanda impresa opcional") en la impresora
 * predeterminada de rol "kitchen". Igual que el ticket de venta, opcional y
 * de mejor esfuerzo: sin impresora configurada, no pasa nada — el llamador
 * decide si eso bloquea o no el flujo.
 */
export async function printKitchenTicket(db: TacoDb, order: KitchenTicketRequest): Promise<DispatchResult | null> {
  const printer = await findDefaultPrinter(db, order.branchId, "kitchen");
  if (!printer) return null;

  const doc = buildKitchenTicket({
    folio: order.folio,
    contextLabel: order.contextLabel,
    items: order.items.map((item) => ({ qty: item.qty, name: item.nameSnapshot, note: item.note })),
    sentAt: order.sentAt,
    charsPerLine: charsPerLineFor(printer),
    cut: printer.cut,
  });

  return dispatchPrintJob(db, printer, doc, "kitchen");
}
