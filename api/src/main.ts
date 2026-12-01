import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { StripBodyTokenInterceptor } from './common/interceptors/strip-body-token.interceptor';
import { createValidationPipe } from './common/pipes/validation.pipe';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  app.enableShutdownHooks();

  // D12 / T6: solo el origen del front. X-Jwt-Secret se permite (y la API lo ignora, D3)
  // para que el preflight de un cliente que lo envíe no falle.
  app.enableCors({
    origin: config
      .getOrThrow<string>('CORS_ORIGIN')
      .split(',')
      .map((origin) => origin.trim()),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Jwt-Secret'],
    exposedHeaders: ['Deprecation', 'Link'],
  });

  app.useGlobalInterceptors(new StripBodyTokenInterceptor());
  app.useGlobalPipes(createValidationPipe());
  // D9: respuesta de error uniforme con errorId; el detalle técnico solo va al log.
  app.useGlobalFilters(new AllExceptionsFilter());

  const port = config.getOrThrow<number>('API_PORT');
  await app.listen(port);
  Logger.log(`API escuchando en http://localhost:${port}`, 'Bootstrap');
}

void bootstrap();
