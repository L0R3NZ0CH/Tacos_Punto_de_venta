import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type { Printer, PrinterInput, PrinterPaperWidth } from "../types/api";

export function usePrinters() {
  return useQuery({
    queryKey: ["printers"],
    queryFn: () => apiFetch<{ printers: Printer[] }>("/printers").then((r) => r.printers),
  });
}

export function usePrinterPreview(paperWidth: PrinterPaperWidth) {
  return useQuery({
    queryKey: ["printer-preview", paperWidth],
    queryFn: () => apiFetch<{ text: string }>(`/printers/preview?paperWidth=${paperWidth}`).then((r) => r.text),
  });
}

export function useCreatePrinter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PrinterInput) => apiFetch<{ printer: Printer }>("/printers", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["printers"] }),
  });
}

export function useUpdatePrinter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<PrinterInput> }) =>
      apiFetch<{ printer: Printer }>(`/printers/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["printers"] }),
  });
}

export function useDeletePrinter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/printers/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["printers"] }),
  });
}

export function useTestPrinter() {
  return useMutation({
    mutationFn: (id: string) => apiFetch<{ printed: boolean; error?: string }>(`/printers/${id}/test`, { method: "POST" }),
  });
}
