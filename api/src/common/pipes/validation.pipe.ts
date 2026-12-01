import {
  BadRequestException,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';

/** Aplana los errores de class-validator (incluidos los anidados) a `{ campo: mensaje }`. */
function collectErrors(
  errors: ValidationError[],
  parent = '',
  acc: Record<string, string> = {},
): Record<string, string> {
  for (const error of errors) {
    const field = parent ? `${parent}.${error.property}` : error.property;
    if (error.constraints?.whitelistValidation) {
      acc[field] = `El campo ${field} no está permitido`;
    } else {
      const first = error.constraints && Object.values(error.constraints)[0];
      if (first) acc[field] = first;
    }
    if (error.children?.length) collectErrors(error.children, field, acc);
  }
  return acc;
}

/**
 * ValidationPipe global:
 * - whitelist + forbidNonWhitelisted: un campo desconocido → 400 (el campo `token` se descarta
 *   antes, en StripBodyTokenInterceptor; D7).
 * - transform: aplica los @Transform (trim, mayúsculas) y convierte tipos.
 * - Un mensaje por campo, y además `errors: { campo: mensaje }` para que el front lo muestre
 *   junto al input correspondiente (HU-02 #4).
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    stopAtFirstError: true,
    exceptionFactory: (validationErrors: ValidationError[]) => {
      const errors = collectErrors(validationErrors);
      return new BadRequestException({
        message: Object.values(errors),
        errors,
      });
    },
  });
}
