/**
 * B-03: límite de intentos de login. Va en un archivo aparte con su PROPIA instancia de la app:
 * el contador del throttler vive en memoria por instancia, así que agotar el límite aquí no
 * afecta a los demás e2e (que hacen pocos logins).
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import {
  LOGIN_ATTEMPTS_PER_MINUTE,
  LOGIN_THROTTLE_MESSAGE,
} from '../src/auth/auth.module';

describe('Límite de intentos de login (e2e, B-03)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(() => app.close());

  it(`tras ${LOGIN_ATTEMPTS_PER_MINUTE} intentos en un minuto responde 429 con el formato de error de la API`, async () => {
    const server = app.getHttpServer();
    const attempt = () =>
      request(server)
        .post('/auth/login')
        .send({ username: 'admin@prueba.local', password: 'mala' });

    for (let i = 0; i < LOGIN_ATTEMPTS_PER_MINUTE; i++) {
      await attempt().expect(401);
    }

    const blocked = await attempt().expect(429);
    expect(blocked.body).toMatchObject({
      statusCode: 429,
      error: 'Too Many Requests',
      message: LOGIN_THROTTLE_MESSAGE,
      path: '/auth/login',
    });
    expect(blocked.body).toHaveProperty('errorId');
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('el límite es solo del login: las demás rutas no se ven afectadas', () =>
    request(app.getHttpServer()).get('/health').expect(200));
});
