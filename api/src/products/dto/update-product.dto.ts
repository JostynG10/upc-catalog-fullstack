import { PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto';

/**
 * PATCH: actualización parcial. Los campos que se envíen siguen las mismas reglas
 * (p. ej. upcCode vacío → 400). PUT usa CreateProductDto (todos los obligatorios).
 */
export class UpdateProductDto extends PartialType(CreateProductDto) {}
