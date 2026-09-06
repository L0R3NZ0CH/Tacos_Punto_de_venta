import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type { Category, CategoryInput, Product, ProductInput } from "../types/api";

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

export function useAdminCategories() {
  return useQuery({
    queryKey: ["categories", "admin"],
    queryFn: () => apiFetch<{ categories: Category[] }>("/categories?includeInactive=1").then((r) => r.categories),
  });
}

export function useAdminProducts() {
  return useQuery({
    queryKey: ["products", "admin"],
    queryFn: () => apiFetch<{ products: Product[] }>("/products?includeInactive=1").then((r) => r.products),
  });
}

function useCatalogInvalidation() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["categories"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
  };
}

export function useCreateCategory() {
  const invalidate = useCatalogInvalidation();
  return useMutation({
    mutationFn: (input: CategoryInput) => apiFetch<{ category: Category }>("/categories", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: invalidate,
  });
}

export function useUpdateCategory() {
  const invalidate = useCatalogInvalidation();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<CategoryInput> }) =>
      apiFetch<{ category: Category }>(`/categories/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: invalidate,
  });
}

export function useCreateProduct() {
  const invalidate = useCatalogInvalidation();
  return useMutation({
    mutationFn: (input: ProductInput) => apiFetch<{ product: Product }>("/products", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: invalidate,
  });
}

export function useUpdateProduct() {
  const invalidate = useCatalogInvalidation();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<ProductInput> }) =>
      apiFetch<{ product: Product }>(`/products/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: invalidate,
  });
}
