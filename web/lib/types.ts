/** Contratos de la API (ver api/src/products/product.mapper.ts y el filtro de errores). */

export type Role = "admin" | "manager";

export interface SessionUser {
  id: number;
  username: string;
  role: Role;
  /** Expiración del token (segundos Unix). */
  exp: number;
}

export interface Product {
  id: number;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  /** YYYY-MM-DDTHH:mm:ssZ (UTC) */
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
  sourceId: number | null;
}

/** Lo que el formulario envía. La auditoría la fija el servidor (D11). */
export interface ProductInput {
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
}

export interface Category {
  code: string;
  name: string | null;
}

export interface Subcategory {
  code: string;
  name: string | null;
  categoryCode: string;
}

/** Cuerpo de error uniforme de la API (D9). */
export interface ApiErrorBody {
  statusCode: number;
  error: string;
  message: string | string[];
  errors?: Record<string, string>;
  errorId?: string;
  timestamp?: string;
  path?: string;
}
