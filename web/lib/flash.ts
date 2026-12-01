/**
 * Mensaje de confirmación de una sola lectura entre pantallas (p. ej. "Producto creado" al
 * volver al listado, HU-02 #7). Vive en sessionStorage y se borra al leerlo.
 */
const FLASH_KEY = "upc.flash";

export function setFlash(message: string): void {
  window.sessionStorage.setItem(FLASH_KEY, message);
}

export function takeFlash(): string | null {
  const message = window.sessionStorage.getItem(FLASH_KEY);
  if (message) window.sessionStorage.removeItem(FLASH_KEY);
  return message;
}
