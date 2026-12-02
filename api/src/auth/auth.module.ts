import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import type { StringValue } from 'ms';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';

/** B-03: intentos de login permitidos por IP y por minuto (solo en POST /auth/login). */
export const LOGIN_ATTEMPTS_PER_MINUTE = 10;
export const LOGIN_THROTTLE_MESSAGE =
  'Demasiados intentos de inicio de sesión. Espere un minuto e intente de nuevo';

@Module({
  imports: [
    UsersModule,
    // B-03: el ThrottlerGuard se aplica SOLO en POST /auth/login (no es global), para no
    // limitar al front ni al resto de la API. El 429 sale con el formato de error de la API.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: LOGIN_ATTEMPTS_PER_MINUTE }],
      errorMessage: LOGIN_THROTTLE_MESSAGE,
    }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          algorithm: 'HS256',
          // Formato ya validado en env.validation.ts (p. ej. 8h, 30m).
          expiresIn: config.getOrThrow<StringValue>('JWT_EXPIRES_IN'),
        },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    // Orden: primero autenticación (401), luego roles (403).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AuthModule {}
