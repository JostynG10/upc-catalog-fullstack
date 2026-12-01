import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Credenciales de login. Se usa en el body (POST) y en la query (GET deprecated). */
export class LoginDto {
  @IsString({ message: 'username debe ser texto' })
  @IsNotEmpty({ message: 'username es obligatorio' })
  @MaxLength(255)
  username!: string;

  @IsString({ message: 'password debe ser texto' })
  @IsNotEmpty({ message: 'password es obligatorio' })
  @MaxLength(255)
  password!: string;
}
