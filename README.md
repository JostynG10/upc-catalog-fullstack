# Catálogo de Productos UPC

> **README provisional.** Se completa en la fase F6. Enunciado: [`PruebaTecnica_Productos_UPC.pdf`](PruebaTecnica_Productos_UPC.pdf).

Aplicación full-stack para administrar un catálogo de productos UPC:

- **Carga** del CSV a PostgreSQL.
- **API REST** en NestJS con autenticación JWT y roles (`admin` / `manager`).
- **Front** en Next.js.

## Stack

| Capa | Tecnología | Puerto |
|---|---|---|
| Base de datos | PostgreSQL 16 (`docker-compose.yml`) | 5432 |
| API | NestJS + TypeScript + Prisma (`api/`) | 3000 |
| Front | Next.js App Router + TypeScript (`web/`) | 3001 |

## Arranque rápido (en construcción)

```bash
# 1. Base de datos
docker compose up -d        # esperar a que aparezca (healthy) en "docker compose ps"

# 2. API: dependencias, migraciones y carga inicial del CSV
cd api
npm install                 # también genera el cliente de Prisma
npm run db:migrate
npm run seed
# → Carga finalizada: categorías=5, subcategorías=17, productos=108, rechazados=11, duplicados=1, filas_origen=120

npm run start:dev           # API en http://localhost:3000

# 3. Front (en otra terminal)
cd web
npm install
npm run dev                 # http://localhost:3001
```

La carga es **idempotente**: se puede ejecutar varias veces sin duplicar datos. Las 120 filas del CSV quedan en la tabla `raw_productos`, cada una con su estado (`loaded` / `rejected` / `duplicate`) y el motivo del rechazo; el detalle se imprime al ejecutar `npm run seed`.

El archivo `.env` de la raíz se incluye a propósito en el repositorio (lo exige el enunciado); contiene solo credenciales locales de prueba.

## Credenciales de prueba

| Usuario | Contraseña | Rol |
|---|---|---|
| admin@prueba.local | Admin123! | admin |
| manager@prueba.local | Manager123! | manager |

## Documentación

- Decisiones y supuestos: [`ia/planes/00-analisis-inicial.md`](ia/planes/00-analisis-inicial.md) y [`ia/decisiones.md`](ia/decisiones.md)
- Plan y estado: [`ia/planes/01-plan-implementacion.md`](ia/planes/01-plan-implementacion.md) y [`ia/bitacora.md`](ia/bitacora.md)
- Uso de IA: [`ia/README.md`](ia/README.md)
- Instrucciones para agentes: [`AGENTS.md`](AGENTS.md)
