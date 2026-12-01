import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Patch,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/jwt-payload.interface';
import { RawParam } from '../common/decorators/raw-param.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import type { ProductResponse } from './product.mapper';
import { ProductsService } from './products.service';

/**
 * Productos (HU-02 / HU-04). Todo requiere `Authorization: Bearer` (guard global).
 * Consultar: admin y manager. Crear, editar y eliminar: solo admin (manager → 403).
 */
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @Roles(Role.admin, Role.manager)
  findAll(): Promise<ProductResponse[]> {
    return this.productsService.findAll();
  }

  @Get(':id')
  @Roles(Role.admin, Role.manager)
  findOne(@RawParam('id', ParseIdPipe) id: number): Promise<ProductResponse> {
    return this.productsService.findOne(id);
  }

  @Post()
  @Roles(Role.admin)
  create(
    @Body() dto: CreateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return this.productsService.create(dto, user);
  }

  /** Reemplazo completo: todos los campos obligatorios. */
  @Put(':id')
  @Roles(Role.admin)
  replace(
    @RawParam('id', ParseIdPipe) id: number,
    @Body() dto: CreateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return this.productsService.replace(id, dto, user);
  }

  /** Actualización parcial. */
  @Patch(':id')
  @Roles(Role.admin)
  update(
    @RawParam('id', ParseIdPipe) id: number,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return this.productsService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@RawParam('id', ParseIdPipe) id: number): Promise<void> {
    return this.productsService.remove(id);
  }

  /**
   * D8 / T7: el enunciado pedía eliminar con GET. Un GET no debe tener efectos (prefetch,
   * crawlers o CSRF podrían borrar datos), así que se responde 405 indicando la alternativa.
   * El id se valida antes de repetirlo en el mensaje (B-14): nunca se devuelve la entrada cruda.
   */
  @Get(':id/delete')
  rejectDeleteViaGet(
    @RawParam('id', ParseIdPipe) id: number,
    @Res({ passthrough: true }) res: Response,
  ): never {
    res.setHeader('Allow', 'DELETE');
    throw new HttpException(
      `Eliminar con GET no está permitido. Use DELETE /products/${id}`,
      HttpStatus.METHOD_NOT_ALLOWED,
    );
  }
}
