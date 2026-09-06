import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type { DashboardSummary } from "../types/api";

export function useDashboardSummary(enabled: boolean) {
  return useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => apiFetch<{ summary: DashboardSummary }>("/dashboard/summary").then((r) => r.summary),
    enabled,
    refetchInterval: 30_000,
  });
}
