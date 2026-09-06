/**
 * Driver por puerto serie (COM), documentado pero no construido todavía:
 * requiere un módulo nativo (p. ej. `serialport`) que el proyecto evita a
 * propósito (§14 — riesgo de recompilación contra Electron) y depende de un
 * dato aún no confirmado, la variante de interfaz real de la TM-T20 (§10).
 * Mismo criterio que el adaptador de PAC en CFDI: se documenta la interfaz
 * en vez de inventar un comportamiento sin poder probarlo contra hardware
 * real. Se implementa en cuanto se confirme que la impresora es serie.
 */
export function printOverSerial(_port: string, _buffer: Buffer): Promise<void> {
  return Promise.reject(
    new Error(
      "El driver serial (COM) todavía no está implementado: pendiente confirmar la variante de interfaz de la impresora (§10 del plan) y evaluar el módulo nativo necesario. Usa network o windows_raw mientras tanto.",
    ),
  );
}
