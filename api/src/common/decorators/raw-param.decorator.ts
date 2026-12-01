import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/**
 * Parámetro de ruta SIN transformar (el texto tal como llegó en la URL).
 *
 * La ValidationPipe global no procesa los decoradores propios (`validateCustomDecorators`
 * es false por defecto), así que los pipes que se pasen aquí reciben el valor original.
 * Uso: `@RawParam('id', ParseIdPipe) id: number` (B-04). En Express 5 un parámetro puede ser
 * string[] (rutas comodín); ParseIdPipe lo rechaza con 400.
 */
export const RawParam = createParamDecorator(
  (name: string, ctx: ExecutionContext): string | string[] | undefined =>
    ctx.switchToHttp().getRequest<Request>().params[name],
);
