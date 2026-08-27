/**
 * Fecha de negocio (§Q3): si son las 2 AM y el corte es a las 5 AM, la venta
 * todavía pertenece al día anterior. Se calcula restando el corte antes de
 * formatear en la zona horaria de la sucursal.
 */
export function computeBusinessDay(nowMs: number, timezone: string, cutoffMin: number): string {
  const adjusted = nowMs - cutoffMin * 60_000;
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(new Date(adjusted));
}
