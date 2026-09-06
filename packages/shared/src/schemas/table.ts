import { z } from "zod";

export const TABLE_STATUSES = ["libre", "ocupada", "reservada", "por_pagar"] as const;

export const TableCreateSchema = z.object({
  name: z.string().min(1, "El nombre es obligatorio."),
  zone: z.string().optional(),
  seats: z.number().int().positive().optional(),
});
export type TableCreateInput = z.infer<typeof TableCreateSchema>;

export const TableUpdateSchema = TableCreateSchema.partial().extend({
  status: z.enum(TABLE_STATUSES).optional(),
});
export type TableUpdateInput = z.infer<typeof TableUpdateSchema>;
