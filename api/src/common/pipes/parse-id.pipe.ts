import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

const MAX_INT4 = 2_147_483_647;

/**
 * Valida el `:id` de la ruta como entero positivo en el rango de la columna (int4), a partir
 * del TEXTO ORIGINAL de la URL. Solo acepta dígitos: rechaza `1e2`, `0x10`, `1.0`, espacios,
 * `0` y valores fuera de rango (B-04). Así cada producto tiene una sola URL.
 *
 * Debe usarse con `@RawParam('id', ParseIdPipe)`: con `@Param`, la ValidationPipe global
 * (transform) convertiría antes el texto con `+value` y `1e2` llegaría aquí como 100.
 */
@Injectable()
export class ParseIdPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    const id =
      typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
    if (!Number.isSafeInteger(id) || id < 1 || id > MAX_INT4) {
      throw new BadRequestException(
        'El id del producto debe ser un número entero positivo',
      );
    }
    return id;
  }
}
