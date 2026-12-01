import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * Credenciales de login. Se usa en el body (POST) y en la query (GET deprecated).
 * Nota: class-validator ejecuta los decoradores de abajo hacia arriba; con stopAtFirstError
 * se informa primero "es obligatorio", luego el tipo y por último la longitud.
 */
export class LoginDto {
  @MaxLength(255, { message: 'username admite como máximo 255 caracteres' })
  @IsString({ message: 'username debe ser texto' })
  @IsNotEmpty({ message: 'username es obligatorio' })
  username!: string;

  @MaxLength(255, { message: 'password admite como máximo 255 caracteres' })
  @IsString({ message: 'password debe ser texto' })
  @IsNotEmpty({ message: 'password es obligatorio' })
  password!: string;
}
