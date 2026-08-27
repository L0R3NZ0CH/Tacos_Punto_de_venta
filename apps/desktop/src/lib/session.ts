/**
 * Token de acceso vigente, fuera de React: así `apiFetch` puede adjuntarlo
 * sin que cada llamada tenga que leerlo del store manualmente.
 */
let currentAccessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  currentAccessToken = token;
}

export function getAccessToken(): string | null {
  return currentAccessToken;
}
