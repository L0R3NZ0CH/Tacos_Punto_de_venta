import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type { Category, Product } from "../types/api";

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => apiFetch<{ categories: Category[] }>("/categories").then((r) => r.categories),
  });
}

export function useProducts() {
  return useQuery({
    queryKey: ["products"],
    queryFn: () => apiFetch<{ products: Product[] }>("/products").then((r) => r.products),
  });
}
