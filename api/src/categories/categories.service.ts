import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface CategoryResponse {
  code: string;
  name: string | null;
}

export interface SubcategoryResponse {
  code: string;
  name: string | null;
  categoryCode: string;
}

/** Consulta de solo lectura (el CRUD de categorías está fuera del alcance). */
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<CategoryResponse[]> {
    return this.prisma.category.findMany({
      select: { code: true, name: true },
      orderBy: { code: 'asc' },
    });
  }

  async findSubcategories(
    categoryCode: string,
  ): Promise<SubcategoryResponse[]> {
    const code = categoryCode.trim().toUpperCase();
    const category = await this.prisma.category.findUnique({
      where: { code },
      select: {
        subcategories: {
          select: { code: true, name: true, categoryCode: true },
          orderBy: { code: 'asc' },
        },
      },
    });
    if (!category) {
      throw new NotFoundException(`La categoría ${code} no existe`);
    }
    return category.subcategories;
  }
}
