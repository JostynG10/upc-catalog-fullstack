import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductsService } from './products.service';

const admin = { sub: 1, username: 'admin@prueba.local', role: Role.admin };

const storedProduct = {
  id: 10,
  upcCode: '778100434956',
  upcDescription: 'Leche Entera 1L',
  subcategoryCode: 'LAC-LEC',
  dateAdded: new Date('2026-01-19T13:52:50Z'),
  updatedDate: new Date('2026-01-31T14:36:50Z'),
  addedBy: 'mrivera',
  modifiedBy: 'kmartinez',
  sourceId: 2,
  subcategory: { code: 'LAC-LEC', categoryCode: 'LAC' },
};

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('error', {
    code,
    clientVersion: 'test',
  });

function createService() {
  const prisma = {
    product: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    category: {
      findUnique: jest.fn(({ where }: { where: { code: string } }) =>
        Promise.resolve(
          ['LAC', 'BEB'].includes(where.code) ? { code: where.code } : null,
        ),
      ),
    },
    subcategory: {
      findUnique: jest.fn(({ where }: { where: { code: string } }) =>
        Promise.resolve(
          where.code === 'LAC-LEC'
            ? { code: 'LAC-LEC', categoryCode: 'LAC' }
            : null,
        ),
      ),
    },
  };
  return {
    prisma,
    service: new ProductsService(prisma as unknown as PrismaService),
  };
}

const dto = (overrides: Partial<CreateProductDto> = {}): CreateProductDto => ({
  upcCode: '999999999901',
  upcDescription: 'Producto de prueba',
  categoryCode: 'LAC',
  subCategoryCode: 'LAC-LEC',
  ...overrides,
});

describe('ProductsService', () => {
  it('crea el producto con la auditoría del servidor, no la del cliente (D11)', async () => {
    const { prisma, service } = createService();
    prisma.product.create.mockResolvedValue({
      ...storedProduct,
      upcCode: '999999999901',
    });

    await service.create(
      dto({ addedBy: 'hacker', dateAdded: '2000-01-01T00:00:00Z' }),
      admin,
    );

    const { data } = (
      prisma.product.create.mock.calls as unknown[][]
    )[0][0] as {
      data: Record<string, unknown>;
    };
    expect(data.addedBy).toBe('admin@prueba.local');
    expect(data.modifiedBy).toBe('admin@prueba.local');
    expect((data.dateAdded as Date).getFullYear()).toBeGreaterThan(2000);
    expect((data.dateAdded as Date).getMilliseconds()).toBe(0);
  });

  it('responde 409 si el UPC ya existe (restricción UNIQUE, P2002)', async () => {
    const { prisma, service } = createService();
    prisma.product.create.mockRejectedValue(prismaError('P2002'));

    await expect(service.create(dto(), admin)).rejects.toThrow(
      ConflictException,
    );
  });

  it('responde 400 si la subcategoría no pertenece a la categoría', async () => {
    const { prisma, service } = createService();

    await expect(
      service.create(dto({ categoryCode: 'BEB' }), admin),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('responde 400 si la categoría o la subcategoría no existen', async () => {
    const { service } = createService();

    await expect(
      service.create(dto({ categoryCode: 'XXX' }), admin),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.create(dto({ subCategoryCode: 'LAC-ZZZ' }), admin),
    ).rejects.toThrow(BadRequestException);
  });

  it('responde 404 al consultar, editar o eliminar un id inexistente', async () => {
    const { prisma, service } = createService();
    prisma.product.findUnique.mockResolvedValue(null);
    prisma.product.delete.mockRejectedValue(prismaError('P2025'));

    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    await expect(service.update(99, {}, admin)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.remove(99)).rejects.toThrow(NotFoundException);
  });

  it('PATCH combina con el producto actual y actualiza la auditoría de modificación', async () => {
    const { prisma, service } = createService();
    prisma.product.findUnique.mockResolvedValue(storedProduct);
    prisma.product.update.mockResolvedValue(storedProduct);

    await service.update(10, { upcDescription: 'Nueva' }, admin);

    const { data } = (
      prisma.product.update.mock.calls as unknown[][]
    )[0][0] as {
      data: Record<string, unknown>;
    };
    expect(data).toMatchObject({
      upcCode: '778100434956',
      upcDescription: 'Nueva',
      subcategoryCode: 'LAC-LEC',
      modifiedBy: 'admin@prueba.local',
    });
    expect(data).not.toHaveProperty('addedBy');
    expect(data).not.toHaveProperty('dateAdded');
  });

  it('devuelve las fechas en formato YYYY-MM-DDTHH:mm:ssZ', async () => {
    const { prisma, service } = createService();
    prisma.product.findUnique.mockResolvedValue(storedProduct);

    const product = await service.findOne(10);

    expect(product.dateAdded).toBe('2026-01-19T13:52:50Z');
    expect(product.categoryCode).toBe('LAC');
  });

  it('PUT reemplaza: una upcDescription omitida queda en null (B-05)', async () => {
    const { prisma, service } = createService();
    prisma.product.findUnique.mockResolvedValue(storedProduct);
    prisma.product.update.mockResolvedValue(storedProduct);

    await service.replace(
      10,
      {
        upcCode: '778100434956',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
      },
      admin,
    );

    const { data } = (
      prisma.product.update.mock.calls as unknown[][]
    )[0][0] as {
      data: Record<string, unknown>;
    };
    expect(data.upcDescription).toBeNull();
  });

  it('PATCH sin upcDescription conserva la descripción actual', async () => {
    const { prisma, service } = createService();
    prisma.product.findUnique.mockResolvedValue(storedProduct);
    prisma.product.update.mockResolvedValue(storedProduct);

    await service.update(10, { subCategoryCode: 'LAC-LEC' }, admin);

    const { data } = (
      prisma.product.update.mock.calls as unknown[][]
    )[0][0] as {
      data: Record<string, unknown>;
    };
    expect(data.upcDescription).toBe('Leche Entera 1L');
  });
});
