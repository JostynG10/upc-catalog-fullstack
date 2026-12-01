import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

const MAX_INT4 = 2_147_483_647;

/**
 * Valida el `:id` de la ruta como entero positivo dentro del rango de la columna (int4).
 * Un id inválido responde 400 en vez de llegar a la BD y provocar un 500.
 * Nota: la ValidationPipe global (transform) ya convirtió el parámetro a número, así que
 * aquí puede llegar NaN; por eso el mensaje no repite el valor recibido.
 */
@Injectable()
export class ParseIdPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    const id =
      typeof value === 'number'
        ? value
        : typeof value === 'string' && /^\d+$/.test(value)
          ? Number(value)
          : NaN;
    if (!Number.isInteger(id) || id < 1 || id > MAX_INT4) {
      throw new BadRequestException(
        'El id del producto debe ser un número entero positivo',
      );
    }
    return id;
  }
}
