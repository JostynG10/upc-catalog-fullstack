import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role, User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { AuthService, INVALID_CREDENTIALS_MESSAGE } from './auth.service';

describe('AuthService', () => {
  const secret = 'secreto-de-pruebas-1234567890';
  const jwtService = new JwtService({
    secret,
    signOptions: { algorithm: 'HS256', expiresIn: '8h' },
  });
  const admin: User = {
    id: 1,
    username: 'admin@prueba.local',
    passwordHash: bcrypt.hashSync('Admin123!', 4),
    role: Role.admin,
    createdAt: new Date(),
  };
  const usersService = {
    findByUsername: jest.fn((username: string) =>
      Promise.resolve(username === admin.username ? admin : null),
    ),
  } as unknown as UsersService;
  const service = new AuthService(usersService, jwtService);

  it('devuelve un JWT HS256 con el rol y con expiración', async () => {
    const { accessToken } = await service.login(
      'admin@prueba.local',
      'Admin123!',
    );
    const [header] = accessToken.split('.');
    expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toEqual({
      alg: 'HS256',
      typ: 'JWT',
    });
    const payload = jwtService.verify<{
      sub: number;
      role: Role;
      iat: number;
      exp: number;
    }>(accessToken);
    expect(payload).toMatchObject({ sub: 1, role: Role.admin });
    expect(payload.exp - payload.iat).toBe(8 * 60 * 60);
  });

  it('rechaza una contraseña incorrecta con el mensaje genérico', async () => {
    await expect(service.login('admin@prueba.local', 'mala')).rejects.toThrow(
      new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE),
    );
  });

  it('rechaza un usuario inexistente con el MISMO mensaje (D6)', async () => {
    await expect(service.login('nadie@x.com', 'Admin123!')).rejects.toThrow(
      new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE),
    );
  });

  it('el token no se puede validar con otro secreto (D3)', async () => {
    const { accessToken } = await service.login(
      'admin@prueba.local',
      'Admin123!',
    );
    const otherSecret = new JwtService({
      secret: 'otro-secreto-cualquiera-123',
    });
    expect(() => {
      otherSecret.verify(accessToken);
    }).toThrow();
  });
});
