import { clearToken, getToken } from "./session";
import type {
  ApiErrorBody,
  Category,
  Product,
  ProductInput,
  Subcategory,
} from "./types";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000"
).replace(/\/$/, "");

/** Error de la API con lo necesario para la UI: estado, mensaje, errores por campo y errorId. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: Record<string, string> = {},
    readonly errorId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** El login maneja su propio 401 (credenciales inválidas): no redirige. */
  skipUnauthorizedRedirect?: boolean;
}

/**
 * Cliente HTTP centralizado. Todas las llamadas a la API pasan por aquí:
 * - Envía `Authorization: Bearer <token>` en TODAS las peticiones (D7). No envía X-Jwt-Secret (D3).
 * - 401: descarta la sesión y vuelve al login (token ausente, inválido o expirado; D4).
 * - 403 y demás errores: lanza ApiError con el mensaje de la API para mostrarlo en pantalla.
 */
export async function apiRequest<T>(
  path: string,
  { method = "GET", body, skipUnauthorizedRedirect = false }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      0,
      `No se pudo conectar con la API (${API_URL}). Verifique que esté en ejecución.`,
    );
  }

  if (response.status === 204) return undefined as T;

  const data: unknown = await response.json().catch(() => null);
  if (response.ok) return data as T;

  const error = (data ?? {}) as Partial<ApiErrorBody>;
  const message = Array.isArray(error.message)
    ? error.message.join(". ")
    : (error.message ?? `Error ${response.status}`);

  // Al descartar la sesión, ProtectedShell detecta que no hay usuario y lleva al login.
  if (response.status === 401 && !skipUnauthorizedRedirect) {
    clearToken({ expired: true });
  }

  throw new ApiError(response.status, message, error.errors, error.errorId);
}

export const api = {
  login: (username: string, password: string) =>
    apiRequest<{ accessToken: string }>("/auth/login", {
      method: "POST",
      body: { username, password },
      skipUnauthorizedRedirect: true,
    }),

  listProducts: () => apiRequest<Product[]>("/products"),
  getProduct: (id: number) => apiRequest<Product>(`/products/${id}`),
  createProduct: (input: ProductInput) =>
    apiRequest<Product>("/products", { method: "POST", body: input }),
  updateProduct: (id: number, input: ProductInput) =>
    apiRequest<Product>(`/products/${id}`, { method: "PUT", body: input }),
  deleteProduct: (id: number) =>
    apiRequest<void>(`/products/${id}`, { method: "DELETE" }),

  listCategories: () => apiRequest<Category[]>("/categories"),
  listSubcategories: (categoryCode: string) =>
    apiRequest<Subcategory[]>(
      `/categories/${encodeURIComponent(categoryCode)}/subcategories`,
    ),
};

/**
 * Mensaje legible para cualquier error. En errores del servidor (5xx) incluye el errorId,
 * que es lo que soporte necesita para encontrar el detalle en los logs (D9).
 */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.isForbidden) {
      return "No tienes permisos para realizar esta acción.";
    }
    return error.status >= 500 && error.errorId
      ? `${error.message} (código de error: ${error.errorId})`
      : error.message;
  }
  return "Ocurrió un error inesperado.";
}
