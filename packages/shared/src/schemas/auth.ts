import { z } from "zod";

export const LoginSchema = z.object({
  username: z.string().min(1, "El usuario es obligatorio."),
  password: z.string().min(1, "La contraseña es obligatoria."),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const PinLoginSchema = z.object({
  username: z.string().min(1, "El usuario es obligatorio."),
  pin: z.string().regex(/^\d{4,6}$/, "El PIN debe tener entre 4 y 6 dígitos."),
});
export type PinLoginInput = z.infer<typeof PinLoginSchema>;

export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8, "La nueva contraseña debe tener al menos 8 caracteres."),
    confirmPassword: z.string().min(1),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmPassword"],
  });
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export const AuthorizeActionSchema = z.object({
  permissionKey: z.string().min(1),
  username: z.string().min(1, "El usuario es obligatorio."),
  password: z.string().min(1, "La contraseña es obligatoria."),
});
export type AuthorizeActionInput = z.infer<typeof AuthorizeActionSchema>;
