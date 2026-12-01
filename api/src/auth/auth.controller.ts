import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import type { LoginResponse } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import type { AuthenticatedUser } from './jwt-payload.interface';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /** Login recomendado: credenciales en el body JSON (D5). */
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  login(@Body() dto: LoginDto): Promise<LoginResponse> {
    return this.authService.login(dto.username, dto.password);
  }

  /**
   * @deprecated Contrato original del enunciado (credenciales en la URL). Se mantiene por
   * compatibilidad, pero las credenciales quedan en logs, historial y proxies (D5).
   * Usar `POST /auth/login`.
   */
  @Public()
  @Get('login')
  @Header('Cache-Control', 'no-store')
  loginDeprecated(
    @Query() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponse> {
    res.setHeader('Deprecation', 'true');
    res.setHeader('Link', '</auth/login>; rel="successor-version"');
    return this.authService.login(dto.username, dto.password);
  }

  /** Datos del usuario autenticado (lo que lleva el token). */
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}
