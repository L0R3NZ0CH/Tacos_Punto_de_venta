import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type { TableInput, TableSummary } from "../types/api";

export function useTables() {
  return useQuery({
    queryKey: ["tables"],
    queryFn: () => apiFetch<{ tables: TableSummary[] }>("/tables").then((r) => r.tables),
    refetchInterval: 5_000,
  });
}

export function useCreateTable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TableInput) => apiFetch<{ table: TableSummary }>("/tables", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tables"] }),
  });
}

export function useUpdateTable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<TableInput> }) =>
      apiFetch<{ table: TableSummary }>(`/tables/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tables"] }),
  });
}
