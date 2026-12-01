import { Role } from '@prisma/client';

/** Contenido del JWT (HS256). Incluye el rol del usuario (HU-03 #1). */
export interface JwtPayload {
  sub: number;
  username: string;
  role: Role;
}

/** Usuario autenticado que los guards adjuntan a la petición. */
export type AuthenticatedUser = JwtPayload;
