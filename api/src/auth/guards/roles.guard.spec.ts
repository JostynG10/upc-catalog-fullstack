import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { RolesGuard } from './roles.guard';

const contextFor = (role?: Role): ExecutionContext =>
  ({
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({
        user: role ? { sub: 1, username: 'u', role } : undefined,
      }),
    }),
  }) as unknown as ExecutionContext;

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);
  const requireRoles = (roles: Role[] | undefined) =>
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(roles);

  afterEach(() => jest.restoreAllMocks());

  it('permite la ruta si no declara roles', () => {
    requireRoles(undefined);
    expect(guard.canActivate(contextFor(Role.manager))).toBe(true);
  });

  it('permite al admin una ruta de solo admin', () => {
    requireRoles([Role.admin]);
    expect(guard.canActivate(contextFor(Role.admin))).toBe(true);
  });

  it('responde 403 al manager en una ruta de escritura (HU-04 #4)', () => {
    requireRoles([Role.admin]);
    expect(() => guard.canActivate(contextFor(Role.manager))).toThrow(
      ForbiddenException,
    );
  });

  it('permite al manager las rutas de consulta', () => {
    requireRoles([Role.admin, Role.manager]);
    expect(guard.canActivate(contextFor(Role.manager))).toBe(true);
  });

  it('responde 403 si no hay usuario en la petición', () => {
    requireRoles([Role.admin]);
    expect(() => guard.canActivate(contextFor(undefined))).toThrow(
      ForbiddenException,
    );
  });
});
