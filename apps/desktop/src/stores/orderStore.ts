import { create } from "zustand";
import { apiFetch } from "../lib/api";
import type { Order } from "../types/api";

interface PaymentInput {
  method: "cash" | "card" | "transfer" | "other";
  amountCents: number;
  tenderedCents?: number;
}

interface OrderState {
  order: Order | null;
  loading: boolean;
  ensureOrder: () => Promise<Order>;
  addProduct: (productId: string) => Promise<void>;
  setItemQty: (itemId: string, qty: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  pay: (payments: PaymentInput[]) => Promise<void>;
  reset: () => void;
}

export const useOrderStore = create<OrderState>((set, get) => ({
  order: null,
  loading: false,

  ensureOrder: async () => {
    const existing = get().order;
    if (existing && existing.status === "pending") return existing;
    const { order } = await apiFetch<{ order: Order }>("/orders", { method: "POST", body: JSON.stringify({}) });
    set({ order });
    return order;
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

  reset: () => set({ order: null }),
}));
