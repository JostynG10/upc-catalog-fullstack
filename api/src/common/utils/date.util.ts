/** Formato de fechas del proyecto: ISO 8601 UTC sin milisegundos (YYYY-MM-DDTHH:mm:ssZ). */
export const ISO_UTC_SECONDS_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/** Convierte una fecha a `YYYY-MM-DDTHH:mm:ssZ`. */
export function toIsoUtcSeconds(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Interpreta una fecha en formato estricto `YYYY-MM-DDTHH:mm:ssZ`.
 * Devuelve null si el formato no es exacto o si la fecha no existe (p. ej. 2026-02-30),
 * porque `new Date()` la "corregiría" en silencio al 2 de marzo.
 */
export function parseIsoUtcSeconds(value: string): Date | null {
  if (!ISO_UTC_SECONDS_REGEX.test(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return toIsoUtcSeconds(date) === value ? date : null;
}

/** Fecha actual truncada a segundos (la BD guarda timestamptz(0)). */
export function nowUtcSeconds(): Date {
  const now = new Date();
  now.setUTCMilliseconds(0);
  return now;
}
