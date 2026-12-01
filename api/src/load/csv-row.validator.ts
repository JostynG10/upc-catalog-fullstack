import { parseIsoUtcSeconds } from '../common/utils/date.util';

/** Columnas esperadas del CSV, en orden. */
export const CSV_COLUMNS = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

export const UPC_REGEX = /^\d{12}$/;

/** Fila del CSV ya normalizada y válida a nivel de campos. */
export interface NormalizedCsvProduct {
  sourceId: number;
  upcDescription: string | null;
  upcCode: string;
  categoryCode: string;
  subcategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string;
  modifiedBy: string;
}

export type CsvRowValidation =
  { ok: true; value: NormalizedCsvProduct } | { ok: false; reason: string };

/**
 * Valida y normaliza una fila del CSV a nivel de campos (sin mirar otras filas).
 * Política (ia/planes/00-analisis-inicial.md, sección 5): trim en todo, códigos en
 * mayúsculas, UPC de exactamente 12 dígitos sin corrección automática, fechas ISO 8601
 * UTC estrictas y válidas, UpdatedDate >= DateAdded y descripción opcional.
 */
export function validateCsvRow(fields: string[]): CsvRowValidation {
  if (fields.length !== CSV_COLUMNS.length) {
    return {
      ok: false,
      reason: `Número de columnas inválido: se esperaban ${CSV_COLUMNS.length} y llegaron ${fields.length}`,
    };
  }

  const [
    rawId,
    rawDescription,
    rawUpc,
    rawCategory,
    rawSubcategory,
    rawDateAdded,
    rawUpdatedDate,
    rawAddedBy,
    rawModifiedBy,
  ] = fields.map((field) => field.trim());

  if (!/^\d+$/.test(rawId)) {
    return { ok: false, reason: `Id inválido: '${rawId}'` };
  }

  if (!rawUpc) return { ok: false, reason: 'UpcCode es obligatorio' };
  if (!UPC_REGEX.test(rawUpc)) {
    return {
      ok: false,
      reason: `UpcCode inválido: debe tener exactamente 12 dígitos (valor: '${rawUpc}')`,
    };
  }

  const categoryCode = rawCategory.toUpperCase();
  const subcategoryCode = rawSubcategory.toUpperCase();
  if (!categoryCode)
    return { ok: false, reason: 'CategoryCode es obligatorio' };
  if (!subcategoryCode) {
    return { ok: false, reason: 'SubCategoryCode es obligatorio' };
  }

  const dateAdded = parseIsoUtcSeconds(rawDateAdded);
  if (!dateAdded) {
    return {
      ok: false,
      reason: `DateAdded inválida: se espera una fecha real en formato YYYY-MM-DDTHH:mm:ssZ (valor: '${rawDateAdded}')`,
    };
  }
  const updatedDate = parseIsoUtcSeconds(rawUpdatedDate);
  if (!updatedDate) {
    return {
      ok: false,
      reason: `UpdatedDate inválida: se espera una fecha real en formato YYYY-MM-DDTHH:mm:ssZ (valor: '${rawUpdatedDate}')`,
    };
  }
  if (updatedDate < dateAdded) {
    return {
      ok: false,
      reason: `Auditoría incoherente: UpdatedDate (${rawUpdatedDate}) es anterior a DateAdded (${rawDateAdded})`,
    };
  }

  if (!rawAddedBy) return { ok: false, reason: 'AddedBy es obligatorio' };
  if (!rawModifiedBy) return { ok: false, reason: 'ModifiedBy es obligatorio' };

  return {
    ok: true,
    value: {
      sourceId: Number(rawId),
      upcDescription: rawDescription || null,
      upcCode: rawUpc,
      categoryCode,
      subcategoryCode,
      dateAdded,
      updatedDate,
      addedBy: rawAddedBy,
      modifiedBy: rawModifiedBy,
    },
  };
}
