import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type { KitchenItemStatus, KitchenQueueOrder } from "../types/api";

export function useKitchenQueue() {
  return useQuery({
    queryKey: ["kitchen-queue"],
    queryFn: () => apiFetch<{ orders: KitchenQueueOrder[] }>("/kitchen/orders").then((r) => r.orders),
    refetchInterval: 4_000,
  });
}

export function useUpdateKitchenItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, status }: { itemId: string; status: KitchenItemStatus }) =>
      apiFetch(`/kitchen/items/${itemId}`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["kitchen-queue"] }),
  });
}
