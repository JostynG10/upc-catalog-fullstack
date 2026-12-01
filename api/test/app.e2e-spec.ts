/**
 * Pruebas e2e contra la base de datos real (la del .env). Requisitos:
 *   docker compose up -d && npm run db:migrate && npm run seed
 * Ejecutar: npm run test:e2e
 * El test crea un producto con un UPC reservado y lo elimina al terminar.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_UPC = '999000000001';

interface ProductBody {
  id: number;
  upcCode: string;
  addedBy: string;
  dateAdded: string;
}

describe('API (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let managerToken: string;

  const login = async (username: string, password: string) => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username, password })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    await app.get(PrismaService).product.deleteMany({
      where: { upcCode: TEST_UPC },
    });
    adminToken = await login('admin@prueba.local', 'Admin123!');
    managerToken = await login('manager@prueba.local', 'Manager123!');
  });

  afterAll(async () => {
    await app.get(PrismaService).product.deleteMany({
      where: { upcCode: TEST_UPC },
    });
    await app.close();
  });

  it('GET /health responde ok con la BD arriba', () =>
    request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect((res) => {
        expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
      }));

  it('login inválido → 401 con mensaje genérico y errorId', () =>
    request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'admin@prueba.local', password: 'mala' })
      .expect(401)
      .expect((res) => {
        expect(res.body).toMatchObject({
          message: 'Usuario o contraseña inválidos',
        });
        expect(res.body).toHaveProperty('errorId');
      }));

  it('GET /auth/login responde 405 con Allow: POST y no devuelve token (D5)', () =>
    request(app.getHttpServer())
      .get('/auth/login')
      .query({ username: 'manager@prueba.local', password: 'Manager123!' })
      .expect(405)
      .expect('Allow', 'POST')
      .expect((res) => {
        expect(res.body).not.toHaveProperty('accessToken');
        expect(res.body).toMatchObject({
          message:
            'Enviar credenciales en la URL no está permitido. Use POST /auth/login con body JSON',
        });
      }));

  it('el token solo en el body no autentica (D7): 401', () =>
    request(app.getHttpServer())
      .post('/products')
      .send({
        token: adminToken,
        upcCode: TEST_UPC,
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
      })
      .expect(401));

  it('GET /products sin token → 401', () =>
    request(app.getHttpServer()).get('/products').expect(401));

  it('el manager puede consultar productos y categorías', async () => {
    const res = await request(app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);
    expect((res.body as unknown[]).length).toBeGreaterThanOrEqual(108);

    await request(app.getHttpServer())
      .get('/categories/LAC/subcategories')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);
  });

  it('el manager recibe 403 al crear, editar o eliminar (HU-04 #4)', async () => {
    const server = app.getHttpServer();
    const auth = `Bearer ${managerToken}`;
    const body = {
      upcCode: TEST_UPC,
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
    };
    await request(server)
      .post('/products')
      .set('Authorization', auth)
      .send(body)
      .expect(403);
    await request(server)
      .put('/products/1')
      .set('Authorization', auth)
      .send(body)
      .expect(403);
    await request(server)
      .delete('/products/1')
      .set('Authorization', auth)
      .expect(403);
  });

  it('el admin completa el ciclo: crear → 409 duplicado → editar → eliminar → 404', async () => {
    const server = app.getHttpServer();
    const auth = `Bearer ${adminToken}`;

    const created = await request(server)
      .post('/products')
      .set('Authorization', auth)
      .send({
        upcCode: TEST_UPC,
        upcDescription: 'Producto e2e',
        categoryCode: 'lac',
        subCategoryCode: 'lac-lec',
        token: 'ignorado',
        addedBy: 'hacker',
      })
      .expect(201);
    const product = created.body as ProductBody;
    expect(product.addedBy).toBe('admin@prueba.local');
    expect(product.dateAdded).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);

    await request(server)
      .post('/products')
      .set('Authorization', auth)
      .send({
        upcCode: TEST_UPC,
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
      })
      .expect(409);

    await request(server)
      .patch(`/products/${product.id}`)
      .set('Authorization', auth)
      .send({ categoryCode: 'BEB' })
      .expect(400);

    await request(server)
      .put(`/products/${product.id}`)
      .set('Authorization', auth)
      .send({
        upcCode: TEST_UPC,
        upcDescription: 'Editado e2e',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-QUE',
      })
      .expect(200);

    await request(server)
      .get(`/products/${product.id}/delete`)
      .set('Authorization', auth)
      .expect(405);

    await request(server)
      .delete(`/products/${product.id}`)
      .set('Authorization', auth)
      .expect(204);
    await request(server)
      .get(`/products/${product.id}`)
      .set('Authorization', auth)
      .expect(404);
  });
});
