import { z } from "zod";
import { DeliveryCreateSchema } from "./delivery.js";

export const OrderChannelSchema = z.enum(["pos", "mobile", "delivery"]);

export const CreateOrderSchema = z
  .object({
    channel: OrderChannelSchema.default("pos"),
    tableId: z.string().uuid().optional(),
    customerId: z.string().uuid().optional(),
    delivery: DeliveryCreateSchema.optional(),
  })
  .refine((data) => data.channel !== "delivery" || data.delivery, {
    message: "Captura los datos de entrega para una orden a domicilio.",
    path: ["delivery"],
  })
  .refine((data) => !(data.tableId && data.delivery), {
    message: "Una orden no puede ser de mesa y a domicilio al mismo tiempo.",
    path: ["tableId"],
  });
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

export const OrderItemModifierSchema = z.object({
  modifierId: z.string().uuid(),
  qty: z.number().int().positive().default(1),
});

export const AddOrderItemSchema = z.object({
  productId: z.string().uuid(),
  qty: z.number().int().positive("La cantidad debe ser mayor a 0."),
  note: z.string().max(280, "La nota es demasiado larga.").optional(),
  modifiers: z.array(OrderItemModifierSchema).default([]),
});
export type AddOrderItemInput = z.infer<typeof AddOrderItemSchema>;

export const UpdateOrderItemSchema = z.object({
  qty: z.number().int().positive().optional(),
  note: z.string().max(280).optional(),
});
export type UpdateOrderItemInput = z.infer<typeof UpdateOrderItemSchema>;

export const OrderDiscountSchema = z.object({
  kind: z.enum(["percentage", "fixed"]),
  value: z.number().positive("El valor del descuento debe ser mayor a 0."),
  reason: z.string().min(1, "El motivo del descuento es obligatorio."),
  /** Vale de autorización supervisora, si quien aplica no tiene el permiso directo. */
  authorizationToken: z.string().optional(),
});
export type OrderDiscountInput = z.infer<typeof OrderDiscountSchema>;

export const PaymentMethodSchema = z.enum(["cash", "card", "transfer", "other"]);

export const PaymentSchema = z.object({
  method: PaymentMethodSchema,
  amountCents: z.number().int().positive("El monto debe ser mayor a 0."),
  tenderedCents: z.number().int().nonnegative().optional(),
  reference: z.string().optional(),
  cardLast4: z.string().regex(/^\d{4}$/).optional(),
});
export type PaymentInput = z.infer<typeof PaymentSchema>;

export const PayOrderSchema = z.object({
  payments: z.array(PaymentSchema).min(1, "Registra al menos un pago."),
  requiresInvoice: z.boolean().default(false),
});
export type PayOrderInput = z.infer<typeof PayOrderSchema>;

export const CancelOrderSchema = z.object({
  reason: z.string().min(1, "El motivo de la cancelación es obligatorio."),
  authorizationToken: z.string().optional(),
});
export type CancelOrderInput = z.infer<typeof CancelOrderSchema>;
