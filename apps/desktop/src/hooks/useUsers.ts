import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type { AdminUser, PermissionDef, Role, UserCreateInput, UserUpdateInput } from "../types/api";

export function useUsers() {
  return useQuery({
    queryKey: ["users"],
    queryFn: () => apiFetch<{ users: AdminUser[] }>("/users").then((r) => r.users),
  });
}

export function useRoles() {
  return useQuery({
    queryKey: ["roles"],
    queryFn: () => apiFetch<{ roles: Role[] }>("/roles").then((r) => r.roles),
  });
}

export function usePermissionDefs() {
  return useQuery({
    queryKey: ["permissions"],
    queryFn: () => apiFetch<{ permissions: PermissionDef[] }>("/permissions").then((r) => r.permissions),
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UserCreateInput) => apiFetch<{ user: AdminUser }>("/users", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UserUpdateInput }) =>
      apiFetch<{ user: AdminUser }>(`/users/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      apiFetch<void>(`/users/${id}/reset-password`, { method: "POST", body: JSON.stringify({ newPassword }) }),
  });
}

export function useCreateRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { key: string; name: string }) => apiFetch<{ role: Role }>("/roles", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["roles"] }),
  });
}

export function useSetRolePermissions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, permissionKeys }: { id: string; permissionKeys: string[] }) =>
      apiFetch<{ role: Role }>(`/roles/${id}/permissions`, { method: "PATCH", body: JSON.stringify({ permissionKeys }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["roles"] }),
  });
}
