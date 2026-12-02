import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import type { LoginResponse } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import type { AuthenticatedUser } from './jwt-payload.interface';

export const LOGIN_VIA_GET_MESSAGE =
  'Enviar credenciales en la URL no está permitido. Use POST /auth/login con body JSON';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Única forma de autenticarse: credenciales en el body JSON (D5, opción A).
   * B-03: máximo 10 intentos por minuto y por IP → 429 (fuerza bruta / credential stuffing).
   */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  login(@Body() dto: LoginDto): Promise<LoginResponse> {
    return this.authService.login(dto.username, dto.password);
  }

  /**
   * D5 (opción A): el enunciado pedía `GET /auth/login?username=&password=`. Las credenciales
   * en la URL quedan en logs, historial y proxies, así que este GET NO autentica: responde 405
   * indicando la alternativa. No lee ni valida los parámetros (mismo patrón que D8).
   */
  @Public()
  @Get('login')
  rejectLoginViaGet(@Res({ passthrough: true }) res: Response): never {
    res.setHeader('Allow', 'POST');
    throw new HttpException(
      LOGIN_VIA_GET_MESSAGE,
      HttpStatus.METHOD_NOT_ALLOWED,
    );
  }

  /** Datos del usuario autenticado (lo que lleva el token). */
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}
