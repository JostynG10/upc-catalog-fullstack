import { join } from 'node:path';
import { ConfigModule } from '@nestjs/config';
import { envValidationSchema } from './env.validation';

/**
 * Configuración compartida por la API y por el CLI de carga.
 * Un solo .env para todo el proyecto (raíz del repo); la ruta funciona desde src/ y dist/.
 */
export const AppConfigModule = ConfigModule.forRoot({
  isGlobal: true,
  envFilePath: join(__dirname, '..', '..', '..', '.env'),
  validationSchema: envValidationSchema,
  validationOptions: { abortEarly: false },
});
