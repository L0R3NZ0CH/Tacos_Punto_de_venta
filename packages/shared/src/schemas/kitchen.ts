import { z } from "zod";

export const KITCHEN_ITEM_STATUSES = ["new", "preparing", "ready", "delivered"] as const;

export const KitchenItemUpdateSchema = z.object({
  status: z.enum(KITCHEN_ITEM_STATUSES),
});
export type KitchenItemUpdateInput = z.infer<typeof KitchenItemUpdateSchema>;
