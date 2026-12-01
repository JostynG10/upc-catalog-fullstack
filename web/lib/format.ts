/**
 * Las fechas llegan como YYYY-MM-DDTHH:mm:ssZ (UTC) y se muestran en ese mismo formato
 * ISO 8601 UTC, legible y sin conversión de zona, para que sean idénticas a las de la API.
 */
export function formatUtc(iso: string): string {
  return iso.replace("T", " ").replace("Z", " UTC");
}

/** Hora actual en el formato de la API (para mostrar la auditoría que asignará el servidor). */
export function nowIsoUtc(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}
