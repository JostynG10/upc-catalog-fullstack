import type { Role, SessionUser } from "./types";

/**
 * Sesión del front. El token se guarda en localStorage (lo pide el enunciado, D13).
 * Riesgo aceptado y documentado: un XSS podría leerlo; en producción iría en una cookie
 * httpOnly. React escapa el contenido y el token expira (D4).
 *
 * El payload del JWT se decodifica SOLO para la UI (mostrar el usuario, ocultar botones según
 * el rol). La autorización real la decide la API, que valida la firma en cada petición.
 */
const TOKEN_KEY = "upc.accessToken";
const SESSION_EVENT = "upc:session";
const EXPIRED_KEY = "upc.sessionExpired";

function decodePayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(base64)
        .split("")
        .map((char) => "%" + char.charCodeAt(0).toString(16).padStart(2, "0"))
        .join(""),
    );
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Usuario del token, o null si no hay token, está mal formado o ya expiró. */
export function userFromToken(token: string | null): SessionUser | null {
  if (!token) return null;
  const payload = decodePayload(token);
  if (!payload) return null;
  const { sub, username, role, exp } = payload;
  if (
    typeof sub !== "number" ||
    typeof username !== "string" ||
    (role !== "admin" && role !== "manager") ||
    typeof exp !== "number"
  ) {
    return null;
  }
  if (exp * 1000 <= Date.now()) return null;
  return { id: sub, username, role: role as Role, exp };
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.dispatchEvent(new Event(SESSION_EVENT));
}

/**
 * Descarta el token. Con `expired` (la API respondió 401) se recuerda el motivo para que el
 * login muestre "tu sesión expiró"; un logout voluntario no lo marca.
 */
export function clearToken(options: { expired?: boolean } = {}): void {
  if (options.expired) window.sessionStorage.setItem(EXPIRED_KEY, "1");
  window.localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event(SESSION_EVENT));
}

/** Lee y borra la marca de sesión expirada. */
export function takeSessionExpired(): boolean {
  const expired = window.sessionStorage.getItem(EXPIRED_KEY) === "1";
  window.sessionStorage.removeItem(EXPIRED_KEY);
  return expired;
}

/** Suscripción para useSyncExternalStore: cambios en esta pestaña y en otras. */
export function subscribeToSession(onChange: () => void): () => void {
  window.addEventListener(SESSION_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SESSION_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
