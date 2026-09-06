import { z } from "zod";

export const DELIVERY_STATUSES = ["recibido", "preparando", "en_camino", "entregado", "cancelado"] as const;

export const DeliveryCreateSchema = z.object({
  phone: z.string().min(7, "Captura un teléfono de contacto."),
  address: z.string().min(1, "La dirección es obligatoria."),
  /** Descripción del domicilio para encontrarlo: "casa azul, portón negro". */
  addressReference: z.string().optional(),
  notes: z.string().optional(),
});
export type DeliveryCreateInput = z.infer<typeof DeliveryCreateSchema>;

export const DeliveryUpdateSchema = z.object({
  status: z.enum(DELIVERY_STATUSES).optional(),
  deliveredBy: z.string().uuid().optional(),
  notes: z.string().optional(),
});
export type DeliveryUpdateInput = z.infer<typeof DeliveryUpdateSchema>;
