import { z } from "zod";

export const PRINTER_DRIVERS = ["network", "serial", "windows_raw", "pdf"] as const;
export const PRINTER_ROLES = ["ticket", "kitchen", "cash_cut"] as const;
export const PRINTER_PAPER_WIDTHS = ["mm58", "mm80"] as const;

export const PrinterCreateSchema = z.object({
  name: z.string().min(1, "El nombre es obligatorio."),
  driver: z.enum(PRINTER_DRIVERS),
  target: z.string().min(1, "Indica la IP:puerto, el nombre de la impresora de Windows, o el puerto COM."),
  paperWidth: z.enum(PRINTER_PAPER_WIDTHS).default("mm80"),
  role: z.enum(PRINTER_ROLES).default("ticket"),
  charsPerLine: z.number().int().positive().optional(),
  cut: z.boolean().default(true),
  drawerPulse: z.boolean().default(false),
  isDefault: z.boolean().default(false),
});
export type PrinterCreateInput = z.infer<typeof PrinterCreateSchema>;

export const PrinterUpdateSchema = PrinterCreateSchema.partial();
export type PrinterUpdateInput = z.infer<typeof PrinterUpdateSchema>;
