import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type { ActiveDelivery, DeliveryUpdateInput, Order, UserDirectoryEntry } from "../types/api";

export function useActiveDeliveries() {
  return useQuery({
    queryKey: ["deliveries-active"],
    queryFn: () => apiFetch<{ orders: ActiveDelivery[] }>("/deliveries/active").then((r) => r.orders),
    refetchInterval: 5_000,
  });
}

export function useUserDirectory() {
  return useQuery({
    queryKey: ["users-directory"],
    queryFn: () => apiFetch<{ users: UserDirectoryEntry[] }>("/users/directory").then((r) => r.users),
  });
}

export function useUpdateDelivery() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, input }: { orderId: string; input: DeliveryUpdateInput }) =>
      apiFetch<{ order: Order }>(`/orders/${orderId}/delivery`, { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["deliveries-active"] }),
  });
}
