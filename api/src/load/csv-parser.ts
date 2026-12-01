import { parse } from 'csv-parse/sync';
import { CSV_COLUMNS } from './csv-row.validator';
import { SourceRow } from './load-planner';

interface CsvRecord {
  record: string[];
  raw: string;
  info: { lines: number };
}

/**
 * Parsea el CSV de productos con un parser real (respeta comillas y comillas escapadas).
 * Conserva el número de línea y la línea literal de cada fila. Una fila con columnas de más
 * no rompe el parseo: se devuelve tal cual y la rechaza el validador.
 */
export function parseProductosCsv(content: Buffer | string): SourceRow[] {
  const records = parse(content, {
    bom: true,
    relax_column_count: true,
    skip_empty_lines: true,
    raw: true,
    info: true,
  }) as unknown as CsvRecord[];

  const [header, ...data] = records;
  const expected = CSV_COLUMNS.join(',');
  const received = header?.record.join(',');
  if (received !== expected) {
    throw new Error(
      `Encabezado del CSV inesperado: '${received}'. Se esperaba '${expected}'`,
    );
  }

  return data.map(({ record, raw, info }) => ({
    lineNumber: info.lines,
    rawLine: raw.replace(/\r?\n$/, ''),
    fields: record,
  }));
}
