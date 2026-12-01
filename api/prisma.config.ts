import path from 'node:path';
import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Un solo .env para todo el proyecto: el de la raíz del repositorio.
config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
  migrations: {
    path: path.join('prisma', 'migrations'),
  },
});
