import { NormalizedCsvProduct, validateCsvRow } from './csv-row.validator';

/** Fila tal como sale del archivo. */
export interface SourceRow {
  lineNumber: number;
  rawLine: string;
  fields: string[];
}

export type PlannedStatus = 'loaded' | 'rejected' | 'duplicate';

export interface PlannedRow extends SourceRow {
  status: PlannedStatus;
  reason: string | null;
  product: NormalizedCsvProduct | null;
}

export interface LoadPlan {
  rows: PlannedRow[];
  /** Códigos de categoría presentes en los productos cargados. */
  categories: string[];
  /** Subcategoría → categoría, de los productos cargados. */
  subcategories: Map<string, string>;
}

/**
 * Decide, sin tocar la BD, qué pasa con cada fila del CSV. Es una función pura y determinista
 * (mismo archivo → mismo plan), lo que hace la carga idempotente y testeable.
 *
 * 1. Copia exacta de una línea anterior → `duplicate`.
 * 2. Validación de campos (validateCsvRow) → `rejected` si falla.
 * 3. Relación subcategoría → categoría: la que declara la MAYORÍA de las filas válidas del
 *    archivo (empate: la primera que aparece). Una fila que contradice esa relación → `rejected`.
 * 4. UPC único: si el UPC ya lo usa una fila anterior cargada (otro producto) → `rejected`.
 *    No se sobrescribe un producto con otro distinto.
 */
export function planLoad(sourceRows: SourceRow[]): LoadPlan {
  const rows: PlannedRow[] = [];
  const firstLineByRaw = new Map<string, number>();
  const candidates: { row: PlannedRow; product: NormalizedCsvProduct }[] = [];

  // Pasos 1 y 2
  for (const source of sourceRows) {
    const duplicateOf = firstLineByRaw.get(source.rawLine);
    if (duplicateOf !== undefined) {
      rows.push({
        ...source,
        status: 'duplicate',
        reason: `Duplicado exacto de la línea ${duplicateOf}`,
        product: null,
      });
      continue;
    }
    firstLineByRaw.set(source.rawLine, source.lineNumber);

    const validation = validateCsvRow(source.fields);
    if (!validation.ok) {
      rows.push({
        ...source,
        status: 'rejected',
        reason: validation.reason,
        product: null,
      });
      continue;
    }
    const row: PlannedRow = {
      ...source,
      status: 'loaded',
      reason: null,
      product: validation.value,
    };
    rows.push(row);
    candidates.push({ row, product: validation.value });
  }

  // Paso 3: relación subcategoría → categoría por mayoría (Map conserva el orden de aparición)
  const votes = new Map<string, Map<string, number>>();
  for (const { product } of candidates) {
    const byCategory =
      votes.get(product.subcategoryCode) ?? new Map<string, number>();
    byCategory.set(
      product.categoryCode,
      (byCategory.get(product.categoryCode) ?? 0) + 1,
    );
    votes.set(product.subcategoryCode, byCategory);
  }
  const ownerOf = new Map<string, string>();
  for (const [subcategory, byCategory] of votes) {
    let best = '';
    let bestCount = -1;
    for (const [category, count] of byCategory) {
      if (count > bestCount) {
        best = category;
        bestCount = count;
      }
    }
    ownerOf.set(subcategory, best);
  }

  // Paso 4: UPC único y resultado final
  const loadedByUpc = new Map<string, PlannedRow>();
  const categories = new Set<string>();
  const subcategories = new Map<string, string>();
  for (const { row, product } of candidates) {
    const owner = ownerOf.get(product.subcategoryCode);
    if (owner !== product.categoryCode) {
      row.status = 'rejected';
      row.reason = `La subcategoría ${product.subcategoryCode} pertenece a la categoría ${owner}, no a ${product.categoryCode}`;
      row.product = null;
      continue;
    }
    const previous = loadedByUpc.get(product.upcCode);
    if (previous) {
      row.status = 'rejected';
      row.reason = `UpcCode duplicado: ${product.upcCode} ya lo usa la línea ${previous.lineNumber} (Id ${previous.product?.sourceId})`;
      row.product = null;
      continue;
    }
    loadedByUpc.set(product.upcCode, row);
    categories.add(product.categoryCode);
    subcategories.set(product.subcategoryCode, product.categoryCode);
  }

  return { rows, categories: [...categories].sort(), subcategories };
}
