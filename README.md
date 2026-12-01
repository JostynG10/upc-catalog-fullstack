# Catálogo de Productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC:
**carga** del CSV oficial a PostgreSQL, **API REST** en NestJS con JWT y roles (`admin` / `manager`) y **front** en Next.js.

Enunciado: [`PruebaTecnica_Productos_UPC.pdf`](PruebaTecnica_Productos_UPC.pdf) · Uso de IA: [`ia/`](ia/README.md)

| Capa | Tecnología | Puerto |
|---|---|---|
| Base de datos | PostgreSQL 16 (`docker-compose.yml` entregado, extendido) | 5432 |
| API | NestJS 11 + TypeScript + Prisma 6 (`api/`) | 3000 |
| Front | Next.js 16 (App Router) + TypeScript + Tailwind (`web/`) | 3001 |

---

## 1. Arranque rápido

**Requisitos:** Node.js 20 o 22 LTS, npm y Docker con Compose v2. Puertos libres: 5432, 3000 y 3001.

El archivo **`.env` está incluido en el repositorio** (lo pide el enunciado; solo tiene credenciales locales de prueba). Un único `.env` en la raíz sirve a la base de datos, a la API y al front: no hay que configurar nada.

```bash
# 1. Base de datos
docker compose up -d
docker compose ps                 # "db" debe aparecer como (healthy)

# 2. API: dependencias, migraciones y carga inicial del CSV
cd api
npm install                       # también genera el cliente de Prisma
npm run db:migrate                # crea las tablas (migraciones de Prisma)
npm run seed                      # carga el CSV y crea los usuarios
npm run start:dev                 # API en http://localhost:3000

# 3. Front (en otra terminal, desde la raíz del repo)
cd web
npm install
npm run dev                       # http://localhost:3001
```

Abre **http://localhost:3001** e inicia sesión con alguno de los usuarios de prueba.

> Para el front en modo producción: `npm run build && npm start` (también en el puerto 3001).

### Credenciales de prueba

| Usuario | Contraseña | Rol | Permisos |
|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | admin | Consultar, crear, editar y eliminar |
| `manager@prueba.local` | `Manager123!` | manager | Solo consultar (las escrituras devuelven 403) |

### Ejemplo de login

```bash
# Login recomendado (credenciales en el body)
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'
# → {"accessToken":"eyJhbGciOiJIUzI1NiIs..."}

# Usar el token
curl http://localhost:3000/products -H "Authorization: Bearer <accessToken>"

# Contrato original del enunciado: se mantiene, pero está deprecated (ver Supuestos y decisiones)
curl "http://localhost:3000/auth/login?username=admin@prueba.local&password=Admin123!"
```

---

## 2. Carga inicial

```bash
cd api && npm run seed
```

Salida (resumida):

```
Filas no cargadas al catálogo (12):
  línea 11 (Id 101) [rejected] UpcCode duplicado: 731135748917 ya lo usa la línea 10 (Id 9)
  línea 17 (Id 2) [duplicate] Duplicado exacto de la línea 3
  línea 81 (Id 112) [rejected] La subcategoría LAC-LEC pertenece a la categoría LAC, no a BEB
  ...
Carga finalizada: categorías=5, subcategorías=17, productos=108, rechazados=11, duplicados=1, filas_origen=120
```

- **No se pierde ningún registro:** las **120 filas** del CSV se guardan tal como vienen (línea literal incluida) en la tabla `raw_productos`, cada una con su estado (`loaded`, `rejected` o `duplicate`) y el motivo. Al catálogo solo pasan las filas válidas.
- **Idempotente:** se puede ejecutar varias veces y los conteos no cambian. Tampoco sobrescribe los cambios hechos después desde la aplicación.
- **También crea los usuarios** `admin@prueba.local` y `manager@prueba.local` (contraseñas con hash bcrypt).
- **Alternativa por HTTP:** `POST /load` (sin token, como pide el enunciado). Está **desactivado por defecto**: se activa con `ENABLE_LOAD_ENDPOINT=true` en el `.env`.

Política por fila (detalle en [`ia/planes/00-analisis-inicial.md`](ia/planes/00-analisis-inicial.md), sección 5):

| Caso en el CSV | Decisión |
|---|---|
| Id 2 repetido e idéntico | Se carga una vez; la copia queda como `duplicate` |
| Id 50 repetido con productos distintos | Se cargan ambos: el Id del CSV no es la clave primaria |
| Id 101: UPC ya usado por el Id 9 | Rechazado (no se sobrescribe un producto con otro) |
| Id 102: UPC con cero a la izquierda (`010433218194`) | Válido |
| Ids 103, 104, 105: 11 dígitos, `4.24E+11`, letra `O` | Rechazados; no se "corrigen" automáticamente |
| Ids 107, 108: espacios, códigos en minúscula | Válidos después de normalizar (trim y mayúsculas) |
| Ids 109, 110: comas y comillas en la descripción | Válidos (se usa un parser CSV real) |
| Id 111: descripción vacía | Válido: la descripción no es obligatoria |
| Id 112: subcategoría de otra categoría | Rechazado |
| Ids 113, 114: categoría o subcategoría vacía | Rechazados: son obligatorias |
| Ids 115, 116: `2026-02-30`, `15/03/2026 10:00` | Rechazados: fecha inexistente o fuera de ISO 8601 |
| Id 117: modificación anterior al alta | Rechazado: auditoría incoherente |
| Id 118: 10 columnas | Rechazado |

---

## 3. Variables de entorno (`.env` en la raíz)

| Variable | Valor incluido | Uso |
|---|---|---|
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_PORT` | `productos_upc` / `prueba` / `prueba123` / `5432` | docker-compose |
| `DATABASE_URL` | `postgresql://prueba:prueba123@localhost:5432/productos_upc` | API (Prisma) |
| `API_PORT` | `3000` | Puerto de la API |
| `JWT_SECRET` | 128 caracteres hex (64 bytes aleatorios, generados con `node:crypto`) | Firma HS256 de los tokens. Solo lo conoce la API. Es de prueba; en producción iría en un gestor de secretos |
| `JWT_EXPIRES_IN` | `8h` | Vigencia del token |
| `CORS_ORIGIN` | `http://localhost:3001` | Orígenes permitidos (separados por coma) |
| `ENABLE_LOAD_ENDPOINT` | `false` | Habilita `POST /load` |
| `CSV_PATH` | `../data/productos.csv` | CSV de la carga (relativo a `api/`) |
| `WEB_PORT` / `NEXT_PUBLIC_API_URL` | `3001` / `http://localhost:3000` | Front |

La API **valida el `.env` al arrancar** (Joi): si falta una variable o tiene un formato inválido, no arranca e indica cuál falla.

---

## 4. API

Todas las rutas, salvo login, `/health` y `/load`, requieren `Authorization: Bearer <token>`.

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| POST | `/auth/login` | público | Login con body `{ username, password }` → `{ accessToken }` |
| GET | `/auth/login?username=&password=` | público | **Deprecated**: contrato original (header `Deprecation: true`) |
| GET | `/auth/me` | autenticado | Datos del token |
| GET | `/products` | admin, manager | Lista todos los productos |
| GET | `/products/:id` | admin, manager | Detalle |
| POST | `/products` | admin | Crea `{ upcCode, upcDescription?, categoryCode, subCategoryCode }` |
| PUT | `/products/:id` | admin | Reemplazo completo (mismos campos obligatorios) |
| PATCH | `/products/:id` | admin | Actualización parcial |
| DELETE | `/products/:id` | admin | Elimina (204) |
| GET | `/products/:id/delete` | — | **405**: usar `DELETE /products/:id` |
| GET | `/categories` | admin, manager | Categorías (solo lectura) |
| GET | `/categories/:categoryCode/subcategories` | admin, manager | Subcategorías de una categoría |
| GET | `/health` | público | Estado de la API y de la BD (200 / 503) |
| POST | `/load` | público | Carga inicial (solo con `ENABLE_LOAD_ENDPOINT=true`) |

**Producto (respuesta):**

```json
{
  "id": 24, "upcCode": "010433218194", "upcDescription": "Agua Mineral 1.5L",
  "categoryCode": "BEB", "subCategoryCode": "BEB-AGU",
  "dateAdded": "2026-03-10T15:20:00Z", "updatedDate": "2026-04-02T18:45:00Z",
  "addedBy": "mrivera", "modifiedBy": "mrivera", "sourceId": 102
}
```

**Códigos de respuesta:** 400 validación (indica el campo) · 401 sin token o token inválido/expirado · 403 el rol no tiene permiso · 404 no existe · 405 método no permitido · 409 UPC duplicado · 500 error inesperado.

**Formato de error** (todas las respuestas de error):

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["La subcategoría LAC-LEC no pertenece a la categoría BEB"],
  "errors": { "subCategoryCode": "La subcategoría LAC-LEC no pertenece a la categoría BEB" },
  "errorId": "ef2bd023-a42e-46d9-a782-f1d67a59138f",
  "timestamp": "2026-12-01T19:20:03Z",
  "path": "/products"
}
```

El detalle técnico (stack, SQL) **nunca** se envía al cliente: se registra en el log de la API con el mismo `errorId`, que es lo que soporte usa para encontrarlo.

---

## 5. Front

| Pantalla | admin | manager |
|---|---|---|
| `/login` | ✓ | ✓ |
| `/products`: tabla con descripción, UPC, categoría, subcategoría y fechas de alta y modificación, con búsqueda | ✓ con crear, editar y eliminar | ✓ solo "Ver" |
| `/products/[id]`: detalle completo con auditoría | ✓ | ✓ |
| `/products/new`, `/products/[id]/edit` | ✓ | aviso de permisos |

- **Cliente HTTP centralizado** (`web/lib/api.ts`): Bearer en todas las peticiones; un **401** descarta la sesión y vuelve al login, y un **403** muestra el aviso de permisos.
- **Formulario:** validación de los campos obligatorios y del UPC de 12 dígitos, y errores de la API junto a cada campo. **Select dependiente** categoría → subcategoría: al cambiar la categoría se recargan las subcategorías y se limpia la selección. Aviso rápido de UPC duplicado; la garantía es el 409 de la API.
- **Eliminar** pide confirmación en un diálogo y, al confirmar, el producto desaparece del listado.
- La auditoría (fechas y usuarios) se muestra en **solo lectura**: la asigna el servidor.

---

## 6. Pruebas

```bash
cd api
npm test            # 41 pruebas unitarias (Jest), sin necesidad de BD
npm run test:e2e    # 7 pruebas e2e (supertest) contra la BD real: requiere BD, migraciones y seed
```

Cubren las reglas de la carga contra el CSV real, los campos obligatorios, el UPC único (409), la subcategoría de otra categoría (400), la auditoría del servidor, el login (mensaje único, HS256, expiración, otro secreto) y los permisos por rol (403 del manager).

---

## 7. Docker (opcional)

```bash
docker compose --profile app up -d --build   # API en un contenedor (migraciones y carga incluidas)
docker compose --profile tools up -d         # Adminer en http://localhost:8080 (servidor "db")
docker compose down -v                       # reinicia desde cero (borra los datos)
```

El servicio `api` usa **`GET /health` como healthcheck** (HU-E2) y espera a que la BD esté healthy. Detén la API local antes de levantarlo (usan el mismo puerto 3000).

---

## 8. Supuestos y decisiones

Las historias de usuario las redactó un PO no técnico y varias piden prácticas inseguras. **Criterio:** cumplir la necesidad de negocio de cada historia, corregir lo inseguro y documentar cada desviación. El detalle está en [`ia/decisiones.md`](ia/decisiones.md).

| # | El enunciado pide | Se implementó | Por qué |
|---|---|---|---|
| D1 | UpcCode como campo numérico | `char(12)` + `CHECK ^[0-9]{12}$` + `UNIQUE` | Un número pierde los ceros a la izquierda (`010433218194` ≠ `10433218194`); el índice único es igual de rápido |
| D2 | Contraseñas legibles desde la BD | Hash **bcrypt** | Guardar contraseñas en claro es un fallo grave; soporte las resetea, no las lee |
| D3 | El front envía `X-Jwt-Secret` y la API firma con él | El secreto vive **solo en la API**; el header se acepta y se ignora | Con el secreto en el front, cualquiera podría firmar un token de admin |
| D4 | El token no expira | Expira según `JWT_EXPIRES_IN` (8 h); con un 401 el front vuelve al login | Un token robado no debe valer para siempre |
| D5 | Login por `GET` con la contraseña en la URL | `POST /auth/login`; el `GET` se mantiene como **deprecated** | Las URLs quedan en logs, historial y proxies |
| D6 | El 401 dice si el usuario no existe o si la contraseña está mal | Mensaje único "Usuario o contraseña inválidos" (y tiempo de respuesta igual) | Evita descubrir qué usuarios existen |
| D7 | Token en el body en POST/PUT/DELETE | `Authorization: Bearer` siempre; el campo `token` del body se descarta | Estándar, no deja el token en los logs del body |
| D8 | Eliminar con `GET /products/:id/delete` | `DELETE /products/:id`; el GET responde 405 | Un GET con efectos se dispara con prefetch, crawlers o CSRF |
| D9 | Errores con el mensaje técnico completo | Mensaje claro + `errorId`; el detalle va solo al log | No exponer el stack, el SQL ni el esquema |
| D10 | El front descarga todo el listado para validar el UPC | `UNIQUE` en la BD → 409; el chequeo en el front es solo ayuda de UX | Condición de carrera; la garantía tiene que estar en la BD |
| D11 | El front envía la auditoría (fechas y usuarios) | La fija el servidor (reloj UTC + usuario del JWT); si se envía, se ignora | El cliente podría falsificarla |
| D12 | CORS desde cualquier origen | `CORS_ORIGIN` del `.env` | Mínimo privilegio |
| D13 | Token en localStorage | **Se acepta**, documentado | Lo pide el PO; React escapa el contenido. En producción iría en una cookie httpOnly |
| D14 | `/load` sin token | Carga por CLI (`npm run seed`); `POST /load` solo con flag | No dejar abierto por defecto un endpoint que escribe datos |

**Otros supuestos:**
- "Cargar todas las filas tal como vienen" se interpreta como **no perder ninguna** (`raw_productos`) sin meter datos inválidos al catálogo.
- La relación subcategoría → categoría es la que declara la mayoría de las filas del CSV.
- El CSV solo trae códigos: los nombres de categorías y subcategorías quedan vacíos; no se inventan.
- Fechas siempre en `YYYY-MM-DDTHH:mm:ssZ` (UTC, sin milisegundos), al recibir y al devolver.
- PUT exige todos los campos y PATCH es parcial; ambos validan que la subcategoría pertenezca a la categoría.
- Versiones fijadas a propósito (NestJS 11, Prisma 6, `@nestjs/config` 4): las más recientes cambiaban a ESM y Vitest o exigían driver adapters. Ver [`ia/decisiones.md`](ia/decisiones.md) (I2, I3, I7).
- Las credenciales del seed y el `.env` son de prueba y se versionan a propósito (las alertas de escáneres de secretos como GitGuardian son falsos positivos, ver I23); en producción irían en un gestor de secretos.

---

## 9. Estructura

```
api/                 NestJS
  prisma/            schema.prisma y migraciones (con CHECK escritos a mano)
  src/auth/          login, JWT, guards globales (JwtAuthGuard, RolesGuard) y decoradores
  src/products/      CRUD, DTOs, mapper
  src/categories/    consulta de categorías y subcategorías
  src/load/          parser, validador por fila, plan de carga, LoadService, POST /load
  src/health/        /health
  src/common/        filtro de excepciones, pipes, interceptor y utilidades de fecha
  src/seed.ts        CLI de carga (npm run seed)
  test/              e2e
web/                 Next.js (App Router)
  app/login          pantalla de login
  app/(app)/products listado, detalle, nuevo y editar (rutas protegidas)
  components/        formulario, detalle, diálogo de confirmación, marco protegido
  lib/               cliente HTTP, sesión, tipos
data/productos.csv   entrada oficial
ia/                  uso de IA: planes, prompts, bitácora y decisiones
AGENTS.md            instrucciones para agentes de IA (CLAUDE.md → @AGENTS.md)
```
