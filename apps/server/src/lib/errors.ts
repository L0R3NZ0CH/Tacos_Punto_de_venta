/**
 * Forma única de error de toda la API (§07). `message` siempre en español y
 * listo para mostrarse al usuario; `code` es para que el cliente decida qué
 * hacer sin tener que parsear texto.
 */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function invalidCredentials(): AppError {
  return new AppError(401, "INVALID_CREDENTIALS", "Usuario o contraseña incorrectos.");
}

export function accountLocked(): AppError {
  return new AppError(
    423,
    "ACCOUNT_LOCKED",
    "Esta cuenta está bloqueada temporalmente por varios intentos fallidos. Intenta de nuevo en unos minutos.",
  );
}

export function unauthorized(message = "Es necesario iniciar sesión."): AppError {
  return new AppError(401, "UNAUTHORIZED", message);
}

export function forbidden(): AppError {
  return new AppError(403, "FORBIDDEN", "No tienes permiso para realizar esta acción.");
}

export function notFound(entity: string): AppError {
  return new AppError(404, "NOT_FOUND", `No se encontró: ${entity}.`);
}
