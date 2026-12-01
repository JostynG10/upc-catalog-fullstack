import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseProductosCsv } from './csv-parser';
import { planLoad } from './load-planner';

/** Prueba el plan de carga contra el CSV oficial (resultado esperado: análisis, sección 5). */
describe('planLoad con data/productos.csv', () => {
  const csv = readFileSync(
    join(__dirname, '..', '..', '..', 'data', 'productos.csv'),
  );
  const plan = planLoad(parseProductosCsv(csv));
  const byStatus = (status: string) =>
    plan.rows.filter((row) => row.status === status);
  const statusOfId = (id: string) =>
    plan.rows.filter((row) => row.fields[0] === id).map((row) => row.status);

  it('procesa las 120 filas: 108 cargadas, 11 rechazadas y 1 duplicada', () => {
    expect(plan.rows).toHaveLength(120);
    expect(byStatus('loaded')).toHaveLength(108);
    expect(byStatus('rejected')).toHaveLength(11);
    expect(byStatus('duplicate')).toHaveLength(1);
  });

  it('obtiene 5 categorías y 17 subcategorías', () => {
    expect(plan.categories).toEqual(['BEB', 'LAC', 'LIM', 'PAN', 'SNK']);
    expect(plan.subcategories.size).toBe(17);
  });

  it('rechaza exactamente los Ids problemáticos', () => {
    const rejectedIds = byStatus('rejected').map((row) => row.fields[0]);
    expect(rejectedIds.sort()).toEqual(
      [
        '101',
        '103',
        '104',
        '105',
        '112',
        '113',
        '114',
        '115',
        '116',
        '117',
        '118',
      ].sort(),
    );
  });

  it('marca la segunda copia del Id 2 como duplicado exacto', () => {
    expect(statusOfId('2')).toEqual(['loaded', 'duplicate']);
  });

  it('carga los dos Id 50 porque son productos distintos', () => {
    expect(statusOfId('50')).toEqual(['loaded', 'loaded']);
  });

  it('rechaza el Id 101 porque su UPC ya lo usa el Id 9', () => {
    const row = plan.rows.find((r) => r.fields[0] === '101');
    expect(row?.reason).toMatch(/UpcCode duplicado: 731135748917/);
  });

  it('rechaza el Id 112: LAC-LEC pertenece a LAC, no a BEB', () => {
    const row = plan.rows.find((r) => r.fields[0] === '112');
    expect(row?.reason).toBe(
      'La subcategoría LAC-LEC pertenece a la categoría LAC, no a BEB',
    );
  });

  it('respeta comillas y comas dentro de la descripción (Ids 109 y 110)', () => {
    const descriptionOf = (id: string) =>
      plan.rows.find((r) => r.fields[0] === id)?.product?.upcDescription;
    expect(descriptionOf('109')).toBe('Galletas de Avena, Pasas y Miel 300g');
    expect(descriptionOf('110')).toBe('Agua "Premium" Alcalina 600ml');
  });

  it('es determinista: el mismo archivo produce el mismo plan', () => {
    const again = planLoad(parseProductosCsv(csv));
    expect(again.rows.map((r) => r.status)).toEqual(
      plan.rows.map((r) => r.status),
    );
  });
});
