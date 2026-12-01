import { validateCsvRow } from './csv-row.validator';

const validRow = (overrides: Partial<Record<number, string>> = {}) => {
  const fields = [
    '1',
    'Leche Entera 1L',
    '778100434956',
    'LAC',
    'LAC-LEC',
    '2026-01-19T13:52:50Z',
    '2026-01-31T14:36:50Z',
    'mrivera',
    'kmartinez',
  ];
  for (const [index, value] of Object.entries(overrides)) {
    fields[Number(index)] = value as string;
  }
  return fields;
};

const reasonOf = (fields: string[]) => {
  const result = validateCsvRow(fields);
  return result.ok ? null : result.reason;
};

describe('validateCsvRow', () => {
  it('acepta una fila válida y la normaliza', () => {
    const result = validateCsvRow(validRow());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      sourceId: 1,
      upcCode: '778100434956',
      categoryCode: 'LAC',
      subcategoryCode: 'LAC-LEC',
    });
    expect(result.value.dateAdded.toISOString()).toBe(
      '2026-01-19T13:52:50.000Z',
    );
  });

  it('conserva el cero a la izquierda del UPC (Id 102)', () => {
    const result = validateCsvRow(validRow({ 2: '010433218194' }));
    expect(result.ok && result.value.upcCode).toBe('010433218194');
  });

  it('aplica trim al UPC (Id 107) y pasa los códigos a mayúsculas (Id 108)', () => {
    const result = validateCsvRow(
      validRow({ 2: ' 863794026546 ', 3: 'lac', 4: 'lac-yog' }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.upcCode).toBe('863794026546');
    expect(result.value.categoryCode).toBe('LAC');
    expect(result.value.subcategoryCode).toBe('LAC-YOG');
  });

  it('acepta descripción vacía como null (Id 111)', () => {
    const result = validateCsvRow(validRow({ 1: '' }));
    expect(result.ok && result.value.upcDescription).toBeNull();
  });

  it.each([
    ['11 dígitos (Id 103)', '10433218194'],
    ['notación científica (Id 104)', '4.24E+11'],
    ['letra O (Id 105)', '32871O122691'],
  ])('rechaza UPC con %s', (_label, upc) => {
    expect(reasonOf(validRow({ 2: upc }))).toMatch(/UpcCode inválido/);
  });

  it('rechaza UPC, categoría o subcategoría vacíos', () => {
    expect(reasonOf(validRow({ 2: '' }))).toBe('UpcCode es obligatorio');
    expect(reasonOf(validRow({ 3: '' }))).toBe('CategoryCode es obligatorio');
    expect(reasonOf(validRow({ 4: '' }))).toBe(
      'SubCategoryCode es obligatorio',
    );
  });

  it('rechaza fechas inexistentes (Id 115) y fuera de ISO 8601 (Id 116)', () => {
    expect(reasonOf(validRow({ 5: '2026-02-30T10:00:00Z' }))).toMatch(
      /DateAdded inválida/,
    );
    expect(reasonOf(validRow({ 5: '15/03/2026 10:00' }))).toMatch(
      /DateAdded inválida/,
    );
  });

  it('rechaza UpdatedDate anterior a DateAdded (Id 117)', () => {
    expect(
      reasonOf(
        validRow({ 5: '2026-06-20T10:00:00Z', 6: '2026-01-05T09:00:00Z' }),
      ),
    ).toMatch(/Auditoría incoherente/);
  });

  it('rechaza un número de columnas distinto de 9 (Id 118)', () => {
    expect(reasonOf([...validRow(), 'extra'])).toMatch(
      /se esperaban 9 y llegaron 10/,
    );
  });
});
