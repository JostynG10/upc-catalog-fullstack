import {
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

function hostFor(url: string) {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', originalUrl: url, url }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();
  let warn: jest.SpyInstance;
  let error: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('no devuelve ni registra la query string (credenciales en la URL, D5)', () => {
    const { host, json } = hostFor(
      '/auth/login?username=admin@prueba.local&password=Admin123!',
    );
    filter.catch(
      new HttpException('No permitido', HttpStatus.METHOD_NOT_ALLOWED),
      host,
    );

    const body = (json.mock.calls as unknown[][])[0][0] as {
      path: string;
      errorId: string;
    };
    expect(body.path).toBe('/auth/login');
    expect(body.errorId).toEqual(expect.any(String));
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).not.toContain('Admin123!');
    expect(logged).toContain('/auth/login');
  });

  it('un error inesperado → 500 con mensaje genérico; el detalle solo va al log', () => {
    const { host, status, json } = hostFor('/products');
    filter.catch(new Error('SELECT * FROM products falló'), host);

    expect(status).toHaveBeenCalledWith(500);
    const body = (json.mock.calls as unknown[][])[0][0] as { message: string };
    expect(body.message).not.toContain('SELECT');
    expect(JSON.stringify(error.mock.calls)).toContain('SELECT');
  });
});
