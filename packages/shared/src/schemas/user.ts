import { z } from "zod";

export const UserCreateSchema = z.object({
  username: z
    .string()
    .min(3, "El usuario debe tener al menos 3 caracteres.")
    .regex(/^[a-zA-Z0-9_.]+$/, "Solo letras, números, punto y guion bajo."),
  fullName: z.string().min(1, "El nombre es obligatorio."),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
  roleId: z.string().uuid("Selecciona un rol."),
});
export type UserCreateInput = z.infer<typeof UserCreateSchema>;

export const UserUpdateSchema = z.object({
  fullName: z.string().min(1).optional(),
  roleId: z.string().uuid().optional(),
  active: z.boolean().optional(),
});
export type UserUpdateInput = z.infer<typeof UserUpdateSchema>;

export const ResetPasswordSchema = z.object({
  newPassword: z.string().min(8, "La nueva contraseña debe tener al menos 8 caracteres."),
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

export const RoleCreateSchema = z.object({
  key: z.string().min(1, "La clave es obligatoria.").regex(/^[a-z0-9_]+$/, "Solo minúsculas, números y guion bajo."),
  name: z.string().min(1, "El nombre es obligatorio."),
});
export type RoleCreateInput = z.infer<typeof RoleCreateSchema>;

export const RolePermissionsSchema = z.object({
  permissionKeys: z.array(z.string()),
});
export type RolePermissionsInput = z.infer<typeof RolePermissionsSchema>;
