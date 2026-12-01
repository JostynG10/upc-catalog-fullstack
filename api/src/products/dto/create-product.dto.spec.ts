import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateProductDto } from './create-product.dto';
import { UpdateProductDto } from './update-product.dto';

/** Errores por campo (el primero de cada uno), como los devuelve la API. */
async function errorsOf(
  cls: typeof CreateProductDto | typeof UpdateProductDto,
  body: object,
) {
  const instance = plainToInstance(cls, body);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
    stopAtFirstError: true,
  });
  return {
    instance,
    fields: Object.fromEntries(
      errors.map((e) => [e.property, Object.values(e.constraints ?? {})[0]]),
    ),
  };
}

describe('CreateProductDto (HU-02 #4)', () => {
  it('exige upcCode, categoryCode y subCategoryCode', async () => {
    const { fields } = await errorsOf(CreateProductDto, {});
    expect(fields).toEqual({
      upcCode: 'upcCode es obligatorio',
      categoryCode: 'categoryCode es obligatorio',
      subCategoryCode: 'subCategoryCode es obligatorio',
    });
  });

  it('normaliza: trim del UPC, códigos en mayúsculas y descripción vacía → null', async () => {
    const { instance, fields } = await errorsOf(CreateProductDto, {
      upcCode: ' 010433218194 ',
      upcDescription: '   ',
      categoryCode: 'lac',
      subCategoryCode: 'lac-lec',
    });
    expect(fields).toEqual({});
    expect(instance).toMatchObject({
      upcCode: '010433218194',
      upcDescription: null,
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
    });
  });

  it('rechaza un UPC que no tiene 12 dígitos o que llega como número', async () => {
    const base = { categoryCode: 'LAC', subCategoryCode: 'LAC-LEC' };
    for (const upcCode of ['10433218194', '32871O122691', '4.24E+11']) {
      const { fields } = await errorsOf(CreateProductDto, {
        ...base,
        upcCode,
      });
      expect(fields.upcCode).toMatch(/12 dígitos/);
    }
    const { fields } = await errorsOf(CreateProductDto, {
      ...base,
      upcCode: 123456789012,
    });
    expect(fields.upcCode).toMatch(/texto/);
  });

  it('acepta los campos de auditoría (D11) pero rechaza campos desconocidos', async () => {
    const { fields } = await errorsOf(CreateProductDto, {
      upcCode: '999999999901',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
      addedBy: 'x',
      dateAdded: 'y',
      precio: 5,
    });
    expect(Object.keys(fields)).toEqual(['precio']);
  });
});

describe('UpdateProductDto (PATCH)', () => {
  it('permite enviar solo algunos campos, pero no vaciar los obligatorios', async () => {
    expect(
      (await errorsOf(UpdateProductDto, { upcDescription: 'x' })).fields,
    ).toEqual({});
    expect(
      (await errorsOf(UpdateProductDto, { upcCode: '' })).fields.upcCode,
    ).toBe('upcCode es obligatorio');
  });
});
