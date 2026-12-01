import { Controller, Get, Param } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CategoriesService,
  CategoryResponse,
  SubcategoryResponse,
} from './categories.service';

/** Listas para los formularios. Requiere token; la consultan admin y manager. */
@Controller('categories')
@Roles(Role.admin, Role.manager)
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  findAll(): Promise<CategoryResponse[]> {
    return this.categoriesService.findAll();
  }

  @Get(':categoryCode/subcategories')
  findSubcategories(
    @Param('categoryCode') categoryCode: string,
  ): Promise<SubcategoryResponse[]> {
    return this.categoriesService.findSubcategories(categoryCode);
  }
}
