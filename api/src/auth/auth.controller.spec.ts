import { HttpException, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { AuthController, LOGIN_VIA_GET_MESSAGE } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  const authService = {
    login: jest.fn(() => Promise.resolve({ accessToken: 'token' })),
  };
  const controller = new AuthController(authService as unknown as AuthService);

  afterEach(() => jest.clearAllMocks());

  it('POST /auth/login delega en AuthService con las credenciales del body', async () => {
    await expect(
      controller.login({ username: 'admin@prueba.local', password: 'x' }),
    ).resolves.toEqual({ accessToken: 'token' });
    expect(authService.login).toHaveBeenCalledWith('admin@prueba.local', 'x');
  });

  it('GET /auth/login responde 405 con Allow: POST y nunca autentica (D5, opción A)', () => {
    const setHeader = jest.fn();
    const res = { setHeader } as unknown as Response;

    let thrown: unknown;
    try {
      controller.rejectLoginViaGet(res);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(HttpException);
    expect((thrown as HttpException).getStatus()).toBe(
      HttpStatus.METHOD_NOT_ALLOWED,
    );
    expect((thrown as HttpException).message).toBe(LOGIN_VIA_GET_MESSAGE);
    expect(setHeader).toHaveBeenCalledWith('Allow', 'POST');
    expect(authService.login).not.toHaveBeenCalled();
  });
});
