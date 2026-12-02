import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from './jwt-auth.guard';

const SECRET = 'secreto-de-pruebas-del-guard-1234567890';
const payload = { sub: 1, username: 'admin@prueba.local', role: Role.admin };

/** Contexto HTTP mínimo con el header Authorization indicado. */
function contextWith(authorization?: string) {
  const request: { headers: Record<string, string>; user?: unknown } = {
    headers: authorization ? { authorization } : {},
  };
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

const base64url = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

describe('JwtAuthGuard (B-07)', () => {
  const jwtService = new JwtService({
    secret: SECRET,
    signOptions: { algorithm: 'HS256', expiresIn: '8h' },
  });
  const reflector = new Reflector();
  const guard = new JwtAuthGuard(reflector, jwtService);
  const isPublic = (value: boolean) =>
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(value);

  beforeEach(() => isPublic(false));
  afterEach(() => jest.restoreAllMocks());

  it('acepta un token HS256 válido y adjunta el usuario a la petición', async () => {
    const { context, request } = contextWith(
      `Bearer ${jwtService.sign(payload)}`,
    );
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual(payload);
  });

  it('rechaza un token expirado → 401', async () => {
    // Mismo secreto, pero sin expiresIn por defecto para poder fijar un exp vencido.
    const expired = new JwtService({ secret: SECRET }).sign(
      { ...payload, exp: Math.floor(Date.now() / 1000) - 10 },
      { algorithm: 'HS256' },
    );
    const { context } = contextWith(`Bearer ${expired}`);
    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rechaza un token firmado con otro secreto (caso X-Jwt-Secret, D3) → 401', async () => {
    const foreign = new JwtService({ secret: 'secreto-del-front-1234567890' });
    const { context } = contextWith(
      `Bearer ${foreign.sign(payload, { algorithm: 'HS256' })}`,
    );
    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rechaza un token con alg: none → 401', async () => {
    const unsigned = `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url(payload)}.`;
    const { context } = contextWith(`Bearer ${unsigned}`);
    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it.each([
    ['sin header Authorization', undefined],
    ['esquema Basic', 'Basic YWRtaW46QWRtaW4xMjMh'],
    ['Bearer sin token', 'Bearer'],
    ['Bearer con un valor que no es JWT', 'Bearer esto-no-es-un-jwt'],
  ])('rechaza %s → 401', async (_label, header) => {
    const { context } = contextWith(header);
    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('deja pasar una ruta @Public() sin token', async () => {
    isPublic(true);
    const { context, request } = contextWith(undefined);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeUndefined();
  });
});
