import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/jwt-payload.interface';
import { nowUtcSeconds } from '../common/utils/date.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import {
  ProductResponse,
  productInclude,
  toProductResponse,
} from './product.mapper';

interface Classification {
  categoryCode: string;
  subCategoryCode: string;
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<ProductResponse[]> {
    const products = await this.prisma.product.findMany({
      include: productInclude,
      orderBy: { id: 'asc' },
    });
    return products.map(toProductResponse);
  }

  async findOne(id: number): Promise<ProductResponse> {
    return toProductResponse(await this.findOrFail(id));
  }

  async create(
    dto: CreateProductDto,
    user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    await this.assertClassification(dto);
    // D11: la auditoría la fija el servidor (reloj UTC + usuario del JWT).
    const now = nowUtcSeconds();
    try {
      const product = await this.prisma.product.create({
        data: {
          upcCode: dto.upcCode,
          upcDescription: dto.upcDescription ?? null,
          subcategoryCode: dto.subCategoryCode,
          dateAdded: now,
          updatedDate: now,
          addedBy: user.username,
          modifiedBy: user.username,
        },
        include: productInclude,
      });
      return toProductResponse(product);
    } catch (error) {
      throw this.translateWriteError(error, dto.upcCode);
    }
  }

  /**
   * PUT: reemplazo completo (B-05). Los campos opcionales omitidos quedan vacíos: una
   * upcDescription que no se envía pasa a null (en PATCH, en cambio, se conserva).
   */
  replace(
    id: number,
    dto: CreateProductDto,
    user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return this.update(
      id,
      { ...dto, upcDescription: dto.upcDescription ?? null },
      user,
    );
  }

  /** PATCH (parcial; también lo usa replace): se combina con el producto actual y se valida. */
  async update(
    id: number,
    dto: UpdateProductDto,
    user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    const current = await this.findOrFail(id);
    const merged = {
      upcCode: dto.upcCode ?? current.upcCode,
      upcDescription:
        dto.upcDescription === undefined
          ? current.upcDescription
          : dto.upcDescription,
      categoryCode: dto.categoryCode ?? current.subcategory.categoryCode,
      subCategoryCode: dto.subCategoryCode ?? current.subcategory.code,
    };
    await this.assertClassification(merged);

    try {
      const product = await this.prisma.product.update({
        where: { id },
        data: {
          upcCode: merged.upcCode,
          upcDescription: merged.upcDescription,
          subcategoryCode: merged.subCategoryCode,
          updatedDate: nowUtcSeconds(),
          modifiedBy: user.username,
        },
        include: productInclude,
      });
      return toProductResponse(product);
    } catch (error) {
      throw this.translateWriteError(error, merged.upcCode, id);
    }
  }

  async remove(id: number): Promise<void> {
    try {
      await this.prisma.product.delete({ where: { id } });
    } catch (error) {
      throw this.translateWriteError(error, undefined, id);
    }
  }

  private async findOrFail(id: number) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: productInclude,
    });
    if (!product) throw this.notFound(id);
    return product;
  }

  /**
   * La categoría debe existir, la subcategoría también y pertenecer a esa categoría.
   * Responde 400 indicando el campo (HU-02 #6, regla de negocio).
   */
  private async assertClassification({
    categoryCode,
    subCategoryCode,
  }: Classification): Promise<void> {
    const [category, subcategory] = await Promise.all([
      this.prisma.category.findUnique({ where: { code: categoryCode } }),
      this.prisma.subcategory.findUnique({ where: { code: subCategoryCode } }),
    ]);

    let field: 'categoryCode' | 'subCategoryCode' | null = null;
    let message = '';
    if (!category) {
      field = 'categoryCode';
      message = `La categoría ${categoryCode} no existe`;
    } else if (!subcategory) {
      field = 'subCategoryCode';
      message = `La subcategoría ${subCategoryCode} no existe`;
    } else if (subcategory.categoryCode !== categoryCode) {
      field = 'subCategoryCode';
      message = `La subcategoría ${subCategoryCode} no pertenece a la categoría ${categoryCode}`;
    }
    if (field) {
      throw new BadRequestException({
        message: [message],
        errors: { [field]: message },
      });
    }
  }

  /** Traduce errores de Prisma a respuestas HTTP con un mensaje de negocio. */
  private translateWriteError(
    error: unknown,
    upcCode?: string,
    id?: number,
  ): unknown {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      // La garantía de unicidad es la restricción UNIQUE de la BD (D10), sin condición de carrera.
      if (error.code === 'P2002') {
        const message = `El UpcCode ${upcCode} ya existe en el catálogo`;
        return new ConflictException({
          message,
          errors: { upcCode: message },
        });
      }
      if (error.code === 'P2025' && id !== undefined) return this.notFound(id);
    }
    return error;
  }

  private notFound(id: number): NotFoundException {
    return new NotFoundException(`El producto con id ${id} no existe`);
  }
}
