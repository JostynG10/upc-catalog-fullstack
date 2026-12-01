import { INestApplication } from '@nestjs/common';
import type { Express } from 'express';
import { ConfigService } from '@nestjs/config';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { StripBodyTokenInterceptor } from './common/interceptors/strip-body-token.interceptor';
import { createValidationPipe } from './common/pipes/validation.pipe';

/**
 * Configuración global de la app HTTP. La comparten main.ts y los tests e2e, para que
 * los tests ejerciten exactamente el mismo comportamiento que producción.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);

  // B-10: no delatar el framework en cada respuesta (X-Powered-By: Express).
  // La app usa @nestjs/platform-express, así que la instancia subyacente es Express.
  const express = app.getHttpAdapter().getInstance() as Express;
  express.disable('x-powered-by');

  // D12 / T6: solo el origen del front. X-Jwt-Secret se permite (y la API lo ignora, D3)
  // para que el preflight de un cliente que lo envíe no falle.
  app.enableCors({
    origin: config
      .getOrThrow<string>('CORS_ORIGIN')
      .split(',')
      .map((origin) => origin.trim()),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Jwt-Secret'],
  });

  // D7 / T8: descarta el campo `token` del body antes de validar.
  app.useGlobalInterceptors(new StripBodyTokenInterceptor());
  app.useGlobalPipes(createValidationPipe());
  // D9: respuesta de error uniforme con errorId; el detalle técnico solo va al log.
  app.useGlobalFilters(new AllExceptionsFilter());
}
