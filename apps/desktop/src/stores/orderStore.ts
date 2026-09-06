import { create } from "zustand";
import { apiFetch } from "../lib/api";
import type { DeliveryCreateInput, Order, TableSummary } from "../types/api";

interface PaymentInput {
  method: "cash" | "card" | "transfer" | "other";
  amountCents: number;
  tenderedCents?: number;
}

export interface DiscountInput {
  kind: "percentage" | "fixed";
  value: number;
  reason: string;
  /** Vale de autorización supervisora, si quien aplica no tiene sales.discount directo. */
  authorizationToken?: string;
}

/** Mesa o domicilio al que pertenece la orden en curso — null en venta rápida de mostrador. */
export type OrderContext = { kind: "table"; id: string; name: string } | { kind: "delivery" } | null;

interface OrderState {
  order: Order | null;
  loading: boolean;
  context: OrderContext;
  ensureOrder: () => Promise<Order>;
  openTableOrder: (table: TableSummary) => Promise<void>;
  openDeliveryOrder: (input: DeliveryCreateInput) => Promise<void>;
  resumeOrder: (orderId: string, context: OrderContext) => Promise<void>;
  addProduct: (productId: string) => Promise<void>;
  setItemQty: (itemId: string, qty: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  sendToKitchen: () => Promise<void>;
  applyDiscount: (input: DiscountInput) => Promise<void>;
  pay: (payments: PaymentInput[]) => Promise<void>;
  reset: () => void;
}

export const useOrderStore = create<OrderState>((set, get) => ({
  order: null,
  loading: false,
  context: null,

  ensureOrder: async () => {
    const existing = get().order;
    if (existing && existing.status === "pending") return existing;
    const { order } = await apiFetch<{ order: Order }>("/orders", { method: "POST", body: JSON.stringify({}) });
    set({ order, context: null });
    return order;
  },

  openTableOrder: async (table) => {
    set({ loading: true });
    try {
      let order: Order;
      if (table.currentOrder) {
        order = (await apiFetch<{ order: Order }>(`/orders/${table.currentOrder.id}`)).order;
      } else {
        order = (await apiFetch<{ order: Order }>("/orders", { method: "POST", body: JSON.stringify({ tableId: table.id }) })).order;
      }
      set({ order, context: { kind: "table", id: table.id, name: table.name } });
    } finally {
      set({ loading: false });
    }
  },

  openDeliveryOrder: async (input) => {
    set({ loading: true });
    try {
      const { order } = await apiFetch<{ order: Order }>("/orders", {
        method: "POST",
        body: JSON.stringify({ channel: "delivery", delivery: input }),
      });
      set({ order, context: { kind: "delivery" } });
    } finally {
      set({ loading: false });
    }
  },

  resumeOrder: async (orderId, context) => {
    set({ loading: true });
    try {
      const { order } = await apiFetch<{ order: Order }>(`/orders/${orderId}`);
      set({ order, context });
    } finally {
      set({ loading: false });
    }
  },

  addProduct: async (productId) => {
    set({ loading: true });
    try {
      const current = await get().ensureOrder();
      const { order } = await apiFetch<{ order: Order }>(`/orders/${current.id}/items`, {
        method: "POST",
        body: JSON.stringify({ productId, qty: 1 }),
      });
      set({ order });
    } finally {
      set({ loading: false });
    }
  },

  setItemQty: async (itemId, qty) => {
    const current = get().order;
    if (!current) return;
    set({ loading: true });
    try {
      if (qty <= 0) {
        const { order } = await apiFetch<{ order: Order }>(`/orders/${current.id}/items/${itemId}`, { method: "DELETE" });
        set({ order });
      } else {
        const { order } = await apiFetch<{ order: Order }>(`/orders/${current.id}/items/${itemId}`, {
          method: "PATCH",
          body: JSON.stringify({ qty }),
        });
        set({ order });
      }
    } finally {
      set({ loading: false });
    }
  },

  removeItem: async (itemId) => {
    await get().setItemQty(itemId, 0);
  },

  sendToKitchen: async () => {
    const current = get().order;
    if (!current) return;
    set({ loading: true });
    try {
      const { order } = await apiFetch<{ order: Order }>(`/orders/${current.id}/send-kitchen`, { method: "POST" });
      set({ order });
    } finally {
      set({ loading: false });
    }
  },

  applyDiscount: async (input) => {
    const current = get().order;
    if (!current) return;
    set({ loading: true });
    try {
      const { order } = await apiFetch<{ order: Order }>(`/orders/${current.id}/discounts`, {
        method: "POST",
        body: JSON.stringify(input),
      });
      set({ order });
    } finally {
      set({ loading: false });
    }
  },

  pay: async (payments) => {
    const current = get().order;
    if (!current) return;
    set({ loading: true });
    try {
      const { order } = await apiFetch<{ order: Order }>(`/orders/${current.id}/payments`, {
        method: "POST",
        body: JSON.stringify({ payments }),
      });
      set({ order });
    } finally {
      set({ loading: false });
    }
  },

  reset: () => set({ order: null, context: null }),
}));
