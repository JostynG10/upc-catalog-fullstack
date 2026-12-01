import { Transform, TransformFnParams } from 'class-transformer';
import {
  Allow,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { UPC_REGEX } from '../../load/csv-row.validator';

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimToNull = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

const trimUpper = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

const CODE_REGEX = /^[A-Z0-9-]{1,20}$/;

/**
 * Datos de un producto (crear y PUT). Reglas de negocio: upcCode, categoryCode y
 * subCategoryCode son obligatorios; upcDescription es opcional.
 * Nota: class-validator ejecuta los decoradores de abajo hacia arriba y se informa el primer error.
 */
export class CreateProductDto {
  /** D1: texto de 12 dígitos (no número), para conservar los ceros a la izquierda. */
  @Matches(UPC_REGEX, {
    message: 'upcCode debe tener exactamente 12 dígitos numéricos',
  })
  @IsString({ message: 'upcCode debe enviarse como texto de 12 dígitos' })
  @IsNotEmpty({ message: 'upcCode es obligatorio' })
  @Transform(trim)
  upcCode!: string;

  @MaxLength(255, {
    message: 'upcDescription admite como máximo 255 caracteres',
  })
  @IsString({ message: 'upcDescription debe ser texto' })
  @IsOptional()
  @Transform(trimToNull)
  upcDescription?: string | null;

  @Matches(CODE_REGEX, { message: 'categoryCode tiene un formato inválido' })
  @IsString({ message: 'categoryCode debe ser texto' })
  @IsNotEmpty({ message: 'categoryCode es obligatorio' })
  @Transform(trimUpper)
  categoryCode!: string;

  @Matches(CODE_REGEX, { message: 'subCategoryCode tiene un formato inválido' })
  @IsString({ message: 'subCategoryCode debe ser texto' })
  @IsNotEmpty({ message: 'subCategoryCode es obligatorio' })
  @Transform(trimUpper)
  subCategoryCode!: string;

  /*
   * D11: el enunciado pide que el front envíe la auditoría. La API la ACEPTA para no romper
   * a ese cliente, pero la IGNORA: la fecha sale del reloj UTC del servidor y el usuario, del JWT.
   */
  @Allow() dateAdded?: unknown;
  @Allow() addedBy?: unknown;
  @Allow() updatedDate?: unknown;
  @Allow() modifiedBy?: unknown;
}
