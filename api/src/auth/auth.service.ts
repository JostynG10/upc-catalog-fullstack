import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { JwtPayload } from './jwt-payload.interface';

/** D6: mismo mensaje si el usuario no existe o si la contraseña es incorrecta. */
export const INVALID_CREDENTIALS_MESSAGE = 'Usuario o contraseña inválidos';

/**
 * Hash de relleno: si el usuario no existe se compara igual contra este hash, para que la
 * respuesta tarde lo mismo y no se pueda saber por tiempo qué usuarios existen (D6).
 */
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('usuario-inexistente', 10);

export interface LoginResponse {
  accessToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async login(username: string, password: string): Promise<LoginResponse> {
    const user = await this.usersService.findByUsername(username.trim());
    const passwordMatches = await bcrypt.compare(
      password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!user || !passwordMatches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      role: user.role,
    };
    // Firmado con HS256 y el JWT_SECRET de la API (D3); expira según JWT_EXPIRES_IN (D4).
    return { accessToken: await this.jwtService.signAsync(payload) };
  }
}
