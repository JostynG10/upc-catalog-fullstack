import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request } from 'express';
import { Observable } from 'rxjs';

/**
 * D7 / T8: el enunciado pedía enviar el token en el body de POST/PUT/DELETE. La API usa
 * siempre `Authorization: Bearer`, y si llega un campo `token` en el body se descarta aquí,
 * antes de la validación, para que `forbidNonWhitelisted` no responda 400 a un cliente que
 * siga el contrato original. Nunca se usa como credencial.
 */
@Injectable()
export class StripBodyTokenInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const body: unknown = request.body;
    if (body && typeof body === 'object' && 'token' in body) {
      delete (body as Record<string, unknown>).token;
    }
    return next.handle();
  }
}
