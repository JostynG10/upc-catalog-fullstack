# Plan de implementación — Catálogo de Productos UPC

> Fuente de verdad de las decisiones: [`00-analisis-inicial.md`](./00-analisis-inicial.md) (D1–D14).
> Estado vivo: este archivo (checkboxes) + [`../bitacora.md`](../bitacora.md).
> Horas en hora Colombia (UTC-5). **Congelar código: 22:30. Entrega: 23:00.**
> Regla: si una fase se atrasa más de 30 min, se avisa y se propone qué recortar. HU-01..04 antes que cualquier extra.

## Decisiones técnicas de implementación (complementan D1–D14)

| # | Decisión |
|---|---|
| T1 | Dos proyectos npm independientes: `api/` (NestJS, puerto 3000) y `web/` (Next.js App Router, puerto 3001). Sin workspaces, para que arrancar sea simple. |
| T2 | ORM: Prisma. Se usa la última versión estable que funcione sin fricción con NestJS. Si Prisma 7 exige driver adapters o una configuración que complique, se fija Prisma 6 y se documenta. |
| T3 | `CHECK (upc_code ~ '^[0-9]{12}$')` y otras restricciones que Prisma no modela se añaden a mano en el `migration.sql` generado. |
| T4 | Fechas con `@db.Timestamptz(0)` y serialización centralizada a `YYYY-MM-DDTHH:mm:ssZ`. |
| T5 | La carga es un script CLI (`npm run seed` en `api/`) que reutiliza un `LoadService` de Nest (contexto de aplicación standalone). `POST /load` solo existe si `ENABLE_LOAD_ENDPOINT=true`. |
| T6 | CORS: origen `CORS_ORIGIN` y `allowedHeaders` que incluye `X-Jwt-Secret`; si no, el preflight de un cliente que envía ese header (D3) fallaría. |
| T7 | `GET /products/:id/delete` responde **405** con un mensaje que indica usar `DELETE /products/:id` (D8). Es más explícito que un 404. |
| T8 | El campo `token` del body se elimina antes de validar (con un interceptor o middleware), así `forbidNonWhitelisted` no responde 400 por él (D7). |

---

## F0 · Setup (12:10 – 12:40) — ✅ terminada a las 12:30

- [x] Leer análisis, PDF, CSV, compose, `.env.example`, README del paquete
- [x] Escribir este plan
- [x] `.gitignore`, `.env` (con `JWT_EXPIRES_IN=8h`, `CORS_ORIGIN`, `ENABLE_LOAD_ENDPOINT=false`, variables del front)
- [x] `AGENTS.md`, `CLAUDE.md`, `ia/README.md`, `ia/bitacora.md`, `ia/decisiones.md`, `ia/prompts/01-arranque.md`, README raíz provisional
- [x] Commit `chore: estructura inicial del repositorio y documentación de IA`
- [x] `api/` con Nest CLI (v11, decisión I2) → commit `chore(api): crear proyecto NestJS`
- [x] `web/` con create-next-app (Next 16.4, TS, ESLint, App Router, Tailwind, puerto 3001) → commit `chore(web): crear proyecto Next.js`
- [x] `docker compose up -d` y verificar `(healthy)` + `select 1`
- [x] Bitácora con el siguiente paso → el usuario hace push

## F1 · HU-01 Modelo y carga (12:40 – 14:30) — ✅ terminada a las 12:56 (1 h 30 min adelantada)

- [x] Prisma 6.19.3 (I3): instalar, `schema.prisma` con `Category`, `Subcategory`, `Product`, `User` (enum `Role`), `RawProducto` (enum `LoadStatus`)
- [x] Migración inicial + `CHECK` del UPC (y fechas y mayúsculas, I5) añadidos a mano → commit `feat(db): modelo inicial con migraciones Prisma`
- [x] Config: `@nestjs/config` 4 con validación Joi del `.env` → commit `feat(config): validar variables de entorno`
- [x] `PrismaModule`/`PrismaService` global
- [x] `LoadService`: parseo con `csv-parse`, normalización, validación por fila (reglas de la sección 5 del análisis), upserts idempotentes en una transacción, `raw_productos` con estado y motivo
- [x] Usuarios semilla con bcrypt (se crean si no existen, I10)
- [x] Script `npm run seed` que imprime el resumen → commit `feat(load): carga idempotente del CSV con resumen`
- [x] Verificación: correr el seed dos veces, mismos conteos; consultas SQL de los conteos

**Criterios de aceptación HU-01**
- [x] #1 Categoría → subcategorías; subcategoría → productos y su categoría (FK en BD)
- [x] #2 Un producto tiene exactamente una subcategoría (FK `NOT NULL`)
- [x] #3 Las 120 filas quedan en `raw_productos` tal como vienen
- [x] #4 Resumen: `categorías=5, subcategorías=17, productos=108, rechazados=11, duplicados=1, filas_origen=120`
- [x] #5 La segunda ejecución no duplica nada
- [x] #6 Existen admin@prueba.local y manager@prueba.local

## F2 · HU-03 Autenticación (14:30 – 15:45) — ✅ terminada a las 13:17

- [x] `UsersModule` (buscar por username)
- [x] `AuthModule`: `POST /auth/login` (body) y `GET /auth/login` (deprecated, header `Deprecation: true`), JWT HS256 con `sub`, `username` y `role`, que expira según `JWT_EXPIRES_IN` — *actualizado en los ajustes de cierre: el GET responde 405 (D5, opción A; I24)*
- [x] Mensaje único de 401: "Usuario o contraseña inválidos" (D6)
- [x] `JwtAuthGuard` global + decorador `@Public()`; `RolesGuard` + `@Roles()`
- [x] Ignorar `X-Jwt-Secret` (D3) y quitar `token` del body (T8)
- [x] Commits `feat(auth)`, `feat(api)` y `test(auth)`, cada uno compilando por separado
- [x] Verificación con curl: login OK, login KO (401), petición sin token (401), token manipulado (401)

**Criterios HU-03**
- [x] #1 Login devuelve `{ accessToken }` HS256 con el rol
- [x] #2 Credenciales inválidas → 401 (mensaje genérico, desviación documentada)
- [x] #3 Sin token o con token inválido → 401
- [x] #5 Manager escribe → 403 (probado con tests unitarios de RolesGuard; la prueba HTTP queda en F3, cuando existan las rutas de productos)

## F3 · HU-02/HU-04 API (15:45 – 17:15) — ✅ terminada a las 14:25

- [x] Filtro global de excepciones con `errorId` + log (D9); mapeo de errores Prisma (P2002 → 409, P2025 → 404)
- [x] `ValidationPipe` global (whitelist, forbidNonWhitelisted, transform), hecho en F2; en F3, un mensaje por campo (`stopAtFirstError`) y `errors: { campo: mensaje }`
- [x] `CategoriesModule`: `GET /categories`, `GET /categories/:code/subcategories`
- [x] `ProductsModule`: listado (con categoría y subcategoría), detalle, crear, PUT/PATCH, DELETE, 405 en `GET /:id/delete`
- [x] DTOs: `upcCode` (12 dígitos, `trim`), `categoryCode` y `subCategoryCode` obligatorios en mayúsculas, `upcDescription` opcional; se valida que la subcategoría pertenezca a la categoría (400)
- [x] La auditoría la fija el servidor (D11); se ignoran los campos de auditoría que envíe el cliente
- [x] Respuesta con fechas `YYYY-MM-DDTHH:mm:ssZ`
- [x] `/health` (HU-E2) si cabe aquí sin coste (10 min)
- [x] Verificación con curl de cada código: 200/201/204, 400, 401, 403, 404, 405, 409 y 500 (BD detenida)
- [x] Extra: `POST /load` detrás de `ENABLE_LOAD_ENDPOINT` (D14)

**Criterios HU-02 (API) / HU-04 (API)**
- [x] HU-02 #2 detalle · #3 404 · #4 400 por campo · #5 409 · #10 500 con `errorId` (sin detalle técnico)
- [x] HU-04 #4 manager → 403 en POST/PUT/PATCH/DELETE

## F4 · Front (17:15 – 20:15) — ✅ terminada a las 15:18

- [x] Cliente HTTP centralizado (`lib/api.ts`): `Authorization: Bearer`, manejo de 401 (limpia la sesión y redirige a `/login`) y 403 (mensaje)
- [x] Sesión: token en localStorage (D13), contexto con el usuario y el rol decodificados del JWT
- [x] `/login` (POST), logout
- [x] `/products`: tabla (descripción, UPC, categoría, subcategoría, alta, modificación), estados de carga, error y vacío
- [x] `/products/[id]`: detalle completo
- [x] `/products/new` y `/products/[id]/edit`: formulario con validación en el cliente, select dependiente (HU-E3: al cambiar la categoría se recargan las subcategorías y se limpia la selección), auditoría de solo lectura, aviso rápido de UPC duplicado contra el listado ya cargado (D10) y 409 como garantía
- [x] Eliminar con confirmación y refrescar el listado
- [x] UI por rol: el manager no ve crear, editar ni eliminar
- [x] Commits `feat(web): ...` por pantalla (login, listado, detalle, formulario)
- [x] Verificación en Chrome (manager y admin) de todos los criterios, incluido el 409 por carrera y el 401 con token falsificado

**Criterios Front**
- [x] HU-02 #1 tabla · #4 validación en el front · #6 selects · #7 confirmación + listado actualizado · #8 confirmación al eliminar
- [x] HU-03 #4 token persistido · #6 logout
- [x] HU-04 #1–#3 listado y detalle como manager, sin acciones de escritura

## F5 · Extras (20:15 – 21:00) — ✅ terminada a las 15:35

- [x] HU-E2 `/health` con `SELECT 1` y tiempo límite de 2 s (hecho en F3)
- [x] HU-E2: servicio `api` en compose (perfil `app`, no cambia el arranque por defecto) con healthcheck contra `/health` → healthy
- [x] HU-E1 Jest: 41 tests unitarios (carga, `AuthService`, `RolesGuard`, `ProductsService`, DTO de productos), documentados en el README
- [x] 7 tests e2e con supertest (login → CRUD → 403/405/409) con `configureApp` compartido
- [x] HU-E3 cubierta en F4 (verificada en el navegador)

## F6 · Cierre (21:00 – 22:30) — ✅ terminada a las 15:40

- [x] README final: requisitos, levantar BD/API/front, carga, variables, credenciales, ejemplo de login con curl, endpoints, **Supuestos y decisiones** (D1–D14 resumidas)
- [x] `ia/` completa: README, prompts, decisiones, bitácora
- [x] Prueba en limpio: `docker compose down -v` → levantar todo siguiendo solo el README
- [x] Código terminado a las 15:40, muy antes del congelamiento de las 22:30. El usuario hace el push final

## Ajustes de cierre (revisión externa, ver `ia/prompts/04-ajustes-cierre.md`)

- [x] D5 → opción A: `GET /auth/login` responde 405 (I24)
- [x] D7 verificado; respaldo por body descartado (I25)
- [x] Guía de pruebas en el README, sección 2 (I26)
- [x] Colección de Postman (I27)
- [x] `JWT_SECRET` aleatorio de 64 bytes (I28)
- [x] Quitar `cacheComponents` y `partialPrefetching` (I29)
- [x] Corrección: el filtro de errores no devuelve la query string (I30)

## Triaje de las auditorías (ver `ia/prompts/07-triaje-auditorias.md`)

- [x] Prioridad 1: B-01, B-02, B-04, B-05, F-03, F-04
- [x] Prioridad 2: B-10, B-12, B-13, B-14, B-09, F-05, F-08, F-14, UX-01
- [x] Prioridad 3: B-07, B-03, F-01, F-07, F-02 (terminada a las 19:15, antes del corte de las 21:30)
- [x] Sección "Resolución" en los reportes, I31–I33 y README

## Plan de recorte (si hay atraso)

1. Quitar el servicio `api` de compose (dejar `/health` sin healthcheck en compose)
2. Reducir los tests a auth y roles
3. Quitar `POST /load` (el CLI basta)
4. Simplificar el estilo del front (HTML semántico + CSS mínimo)
