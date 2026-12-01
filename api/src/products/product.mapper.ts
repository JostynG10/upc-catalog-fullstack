import { Prisma } from '@prisma/client';
import { toIsoUtcSeconds } from '../common/utils/date.util';

/** Producto con su subcategoría (de la que se deriva la categoría). */
export const productInclude = {
  subcategory: { select: { code: true, categoryCode: true } },
} satisfies Prisma.ProductInclude;

export type ProductWithClassification = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;

/** Contrato de la API para un producto. Fechas en YYYY-MM-DDTHH:mm:ssZ. */
export interface ProductResponse {
  id: number;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
  /** Id de la fila de origen en el CSV (null si se creó desde la API). */
  sourceId: number | null;
}

export function toProductResponse(
  product: ProductWithClassification,
): ProductResponse {
  return {
    id: product.id,
    upcCode: product.upcCode,
    upcDescription: product.upcDescription,
    categoryCode: product.subcategory.categoryCode,
    subCategoryCode: product.subcategory.code,
    dateAdded: toIsoUtcSeconds(product.dateAdded),
    updatedDate: toIsoUtcSeconds(product.updatedDate),
    addedBy: product.addedBy,
    modifiedBy: product.modifiedBy,
    sourceId: product.sourceId,
  };
}
