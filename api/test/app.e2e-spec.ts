/**
 * Pruebas e2e contra la base de datos real (la del .env). Requisitos:
 *   docker compose up -d && npm run db:migrate && npm run seed
 * Ejecutar: npm run test:e2e
 * El test crea un producto con un UPC reservado y lo elimina al terminar. El test de recarga
 * (B-01) edita temporalmente el UPC de un producto cargado y lo restaura al terminar.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { LoadService } from '../src/load/load.service';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_UPC = '999000000001';
/** UPC temporal para el test de recarga (B-01). */
const EDITED_UPC = '999000000002';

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

  it('GET /health responde ok con la BD arriba y sin X-Powered-By (B-10)', () =>
    request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect((res) => {
        expect(res.headers['x-powered-by']).toBeUndefined();
      })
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

  it('ids ambiguos en la URL → 400 (B-04)', async () => {
    for (const id of ['1e2', '0x10', '1.0', '%205']) {
      await request(app.getHttpServer())
        .get(`/products/${id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
    }
  });

  it('GET /products/:id/delete valida el id antes de repetirlo (B-14)', async () => {
    const server = app.getHttpServer();
    const auth = `Bearer ${adminToken}`;
    await request(server)
      .get('/products/%3Cscript%3E/delete')
      .set('Authorization', auth)
      .expect(400)
      .expect((res) => {
        expect(JSON.stringify(res.body)).not.toContain('<script>');
      });
    await request(server)
      .get('/products/24/delete')
      .set('Authorization', auth)
      .expect(405)
      .expect('Allow', 'DELETE');
  });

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

  it('recargar el CSV no duplica un producto cuyo UPC se editó desde la API (B-01)', async () => {
    const prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = `Bearer ${adminToken}`;

    // Producto cargado desde la línea 2 del CSV (Id 1).
    const raw = await prisma.rawProducto.findUniqueOrThrow({
      where: { lineNumber: 2 },
      select: { productId: true },
    });
    const productId = raw.productId as number;
    const original = await prisma.product.findUniqueOrThrow({
      where: { id: productId },
      select: { upcCode: true },
    });
    const countBefore = await prisma.product.count();

    try {
      await request(server)
        .patch(`/products/${productId}`)
        .set('Authorization', auth)
        .send({ upcCode: EDITED_UPC })
        .expect(200);

      await app.get(LoadService).run();

      expect(await prisma.product.count()).toBe(countBefore);
      expect(
        await prisma.product.count({ where: { upcCode: original.upcCode } }),
      ).toBe(0);
      const edited = await prisma.product.findUniqueOrThrow({
        where: { id: productId },
      });
      expect(edited.upcCode).toBe(EDITED_UPC);
      const rawAfter = await prisma.rawProducto.findUniqueOrThrow({
        where: { lineNumber: 2 },
      });
      expect(rawAfter.productId).toBe(productId);
    } finally {
      await prisma.product.update({
        where: { id: productId },
        data: { upcCode: original.upcCode },
      });
    }
  });
});
