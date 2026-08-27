import { z } from "zod";

export const CategoryCreateSchema = z.object({
  name: z.string().min(1, "El nombre es obligatorio."),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "El color debe ser un código hexadecimal, ej. #E85D3B.").optional(),
  sortOrder: z.number().int().nonnegative().default(0),
});
export type CategoryCreateInput = z.infer<typeof CategoryCreateSchema>;

export const CategoryUpdateSchema = CategoryCreateSchema.partial().extend({
  active: z.boolean().optional(),
});
export type CategoryUpdateInput = z.infer<typeof CategoryUpdateSchema>;

export const ProductCreateSchema = z.object({
  categoryId: z.string().uuid("Selecciona una categoría."),
  name: z.string().min(1, "El nombre es obligatorio."),
  description: z.string().optional(),
  priceCents: z.number().int().nonnegative("El precio debe ser mayor o igual a 0."),
  costCents: z.number().int().nonnegative("El costo debe ser mayor o igual a 0.").default(0),
  taxRateBp: z.number().int().min(0).max(10000).default(1600),
  taxIncluded: z.boolean().default(true),
  available: z.boolean().default(true),
  imagePath: z.string().optional(),
  sortOrder: z.number().int().nonnegative().default(0),
});
export type ProductCreateInput = z.infer<typeof ProductCreateSchema>;

export const ProductUpdateSchema = ProductCreateSchema.partial().extend({
  active: z.boolean().optional(),
  /** Motivo del cambio, requerido cuando se modifica priceCents (queda en price_history). */
  priceChangeReason: z.string().optional(),
});
export type ProductUpdateInput = z.infer<typeof ProductUpdateSchema>;
