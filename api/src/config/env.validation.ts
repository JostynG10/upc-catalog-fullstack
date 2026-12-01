import * as Joi from 'joi';

/**
 * Esquema de validación del .env. Si falta una variable obligatoria o tiene un
 * formato inválido, la API no arranca y muestra qué variable falla.
 * Se permiten variables desconocidas (POSTGRES_*, NEXT_PUBLIC_*, etc.).
 */
export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  API_PORT: Joi.number().port().default(3000),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgresql', 'postgres'] })
    .required(),
  // D3: el secreto vive solo en la API.
  JWT_SECRET: Joi.string().min(16).required(),
  // D4: el token expira (formato de "ms"/jsonwebtoken: 8h, 30m, 1d...).
  JWT_EXPIRES_IN: Joi.string()
    .pattern(/^\d+[smhd]$/)
    .default('8h'),
  // D12: orígenes permitidos por CORS, separados por coma.
  CORS_ORIGIN: Joi.string().default('http://localhost:3001'),
  // D14: POST /load deshabilitado por defecto.
  ENABLE_LOAD_ENDPOINT: Joi.boolean().default(false),
  CSV_PATH: Joi.string().default('../data/productos.csv'),
}).unknown(true);
