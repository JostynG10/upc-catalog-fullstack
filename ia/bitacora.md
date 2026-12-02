# Bitácora de trabajo

Horas en hora Colombia (UTC-5). Entrada más reciente al final.

---

## 2026-12-01 11:19–11:50 · Análisis previo (claude.ai)
- **Hecho:** análisis del PDF y del CSV → `ia/planes/00-analisis-inicial.md` (D1–D14) y `ia/prompts/00-chat-analisis.md`.
- **Siguiente paso:** arrancar la implementación con Claude Code.

## 2026-12-01 12:10–12:20 · F0 · Lectura, plan y documentación base
- **Hecho:** lectura de todo el material. Verifiqué los conteos del CSV (108/11/1, 5 categorías, 17 subcategorías). Escribí el plan `ia/planes/01-plan-implementacion.md`; el candidato lo aprobó. Creé `.gitignore`, `.env`, `AGENTS.md`, `CLAUDE.md`, `ia/README.md`, `ia/decisiones.md`, `ia/prompts/01-arranque.md` y el README raíz provisional.
- **Problemas:** el prompt decía `ia/plans/`, pero la carpeta (y el PDF) usan `ia/planes/` → se usa `planes` (decisión I1).
- **Commit:** `chore: estructura inicial del repositorio y documentación de IA`
- **Siguiente paso:** crear `api/` con Nest CLI.

## 2026-12-01 12:20–12:25 · F0 · Scaffold de la API
- **Hecho:** `api/` con `@nestjs/cli@11` (NestJS 11.x, TypeScript 5.7, Jest 30). `npm run build` OK; `npm test` 1/1 OK.
- **Problemas:** la CLI `latest` generó NestJS 12 (ESM + Vitest + telemetría `@nestjs/observe`) y la instalación de dependencias falló. Se descartó y se regeneró con v11 (decisión I2).
- **Commit:** `chore(api): crear proyecto NestJS 11`
- **Siguiente paso:** commit de `web/` (Next.js 16) y levantar Postgres.

## 2026-12-01 12:25–12:28 · F0 · Scaffold del front
- **Hecho:** `web/` con create-next-app (Next.js 16.4.6, React 19.3, TS, ESLint, App Router, Tailwind 4). Scripts `dev`/`start` en el puerto 3001. `next.config.ts` carga el `.env` de la raíz con `@next/env` (un solo `.env`) y expone `NEXT_PUBLIC_API_URL`. `npm run build` y `npm run lint` OK; `npm run dev` responde 200 en http://localhost:3001.
- **Notas:** Next 16 trae `web/AGENTS.md`, que pide leer `node_modules/next/dist/docs/` antes de escribir código (la API cambió respecto a versiones anteriores). Se mantiene ese archivo.
- **Commit:** `chore(web): crear proyecto Next.js en el puerto 3001`
- **Siguiente paso:** levantar Postgres con docker compose.

## 2026-12-01 12:28–12:30 · F0 · Base de datos y cierre de F0
- **Hecho:** `docker compose up -d` → `prueba-upc-db` **(healthy)**; `select 1` OK (PostgreSQL 16.16); el CSV está montado en `/data/productos.csv` dentro del contenedor.
- **Problemas:** en Git Bash, `docker exec ... ls /data` convierte la ruta a `C:/Program Files/Git/data`; se usa `MSYS_NO_PATHCONV=1`. La terminal advierte que git convierte LF → CRLF (no bloquea).
- **Estado:** F0 completa, 30 min adelantada respecto al cronograma. 4 commits locales, pendientes de push por el candidato.
- **Siguiente paso exacto (F1 · HU-01):**
  1. En `api/`: `npm i @prisma/client @nestjs/config class-validator class-transformer bcrypt csv-parse` y `npm i -D prisma @types/bcrypt`. Revisar si Prisma 7 exige driver adapter o `prisma.config.ts`; si complica, fijar Prisma 6 (T2).
  2. `npx prisma init` → `schema.prisma` con `Category`, `Subcategory`, `Product`, `User` (enum `Role`), `RawProducto` (enum `LoadStatus`), según la sección 4 del análisis. Que `DATABASE_URL` se lea del `.env` de la raíz.
  3. `npx prisma migrate dev --name init --create-only`, añadir a mano el `CHECK` del UPC en `migration.sql` y aplicar → commit `feat(db): modelo inicial con migraciones Prisma`.

## 2026-12-01 12:46 · F0 · Finales de línea
- **Hecho:** el candidato hizo push de F0 y pidió eliminar el aviso de conversión LF → CRLF. Añadí `.gitattributes` con `* text=auto eol=lf` y los binarios (PDF, imágenes) marcados como `binary`. `git add --renormalize .` no modificó ningún archivo (el índice ya estaba en LF) y `git add` ya no muestra el aviso.
- **Commit:** `chore: forzar finales de línea LF con .gitattributes`
- **Siguiente paso exacto:** F1 · HU-01, sin cambios respecto a la entrada anterior (instalar Prisma, `schema.prisma`, migración `init` con el `CHECK` del UPC).

## 2026-12-01 12:48–12:51 · F1 · Modelo y migración
- **Hecho:** dependencias de F1 instaladas (Prisma 6.19.3, @nestjs/config, class-validator, class-transformer, bcrypt, csv-parse, joi, dotenv). `prisma.config.ts` lee el `.env` de la raíz. `schema.prisma` con Category, Subcategory, Product, User (enum Role) y RawProducto (enum LoadStatus). Migración `init` con 4 `CHECK` a mano (formato del UPC, orden de fechas, códigos en mayúsculas). Scripts `postinstall` (prisma generate), `db:migrate`, `db:migrate:dev` y `db:reset`.
- **Verificación:** `prisma migrate status` → "Database schema is up to date". INSERT de prueba: UPC de 11 dígitos, fechas invertidas y código en minúsculas → rechazados por CHECK; `010433218194` → aceptado. Build y test OK.
- **Problemas:** `prisma.config.ts` en la raíz de api/ desplazaba la salida a `dist/src/` → se excluye en `tsconfig.build.json`. Vulnerabilidades de npm audit solo en la CLI de Prisma (I3).
- **Commit:** `feat(db): modelo inicial con migraciones Prisma`
- **Siguiente paso exacto:** `ConfigModule` global con validación Joi del .env (`envFilePath: '../.env'`) y `PrismaModule`/`PrismaService` global → commit `feat(config): validar variables de entorno`.

## 2026-12-01 12:50–12:52 · F1 · Configuración y Prisma en Nest
- **Hecho:** `ConfigModule` global que lee `../.env` (ruta resuelta desde `__dirname`, funciona en src/ y dist/) con validación Joi (`src/config/env.validation.ts`). `PrismaModule` global con `PrismaService`. `main.ts` usa `API_PORT` y shutdown hooks.
- **Verificación:** `node dist/main` → arranca y `GET /` responde 200. Con `JWT_SECRET=corto DATABASE_URL=nope` → no arranca: "Config validation error: DATABASE_URL must be a valid uri… JWT_SECRET length must be at least 16".
- **Problemas:** `@nestjs/config` 12 no acepta opciones de Joi → se fija la 4.0.4 (I7).
- **Commit:** `feat(config): validar variables de entorno y registrar Prisma`
- **Siguiente paso exacto:** `LoadModule` en `src/load/`: `csv-row.validator.ts` (función pura por fila, reglas de la sección 5 del análisis), `load.service.ts` (parseo con csv-parse, transacción idempotente, usuarios semilla con bcrypt, resumen) y `src/seed.ts` (contexto standalone) + script `npm run seed`.

## 2026-12-01 12:53–12:56 · F1 · Carga del CSV (HU-01)
- **Hecho:** `src/load/`: `csv-parser.ts` (csv-parse con línea literal y número de línea), `csv-row.validator.ts` (reglas por fila), `load-planner.ts` (plan puro: duplicados exactos, relación subcategoría → categoría por mayoría, UPC único), `load.service.ts` (transacción idempotente y usuarios con bcrypt) y CLI `src/seed.ts` → `npm run seed`. `AppConfigModule` compartido por la API y el CLI. Utilidades de fecha `YYYY-MM-DDTHH:mm:ssZ` en `common/utils/date.util.ts`.
- **Verificación:**
  - `npm run seed` (dos veces) → `Carga finalizada: categorías=5, subcategorías=17, productos=108, rechazados=11, duplicados=1, filas_origen=120`, con el motivo de cada una de las 12 filas no cargadas.
  - En la BD: 5/17/108/120/2; `raw_productos`: 108 loaded, 11 rejected, 1 duplicate. Id 102 conserva `010433218194`, los Id 109 y 110 conservan la coma y las comillas, la fila 118 se guarda literal en `raw_line`, contraseñas `$2b$10$…`.
  - `npm test` → 21/21 (validador y plan contra el CSV real). Lint OK.
- **Problemas:** un heredoc de bash con comillas falló al escribir archivos → se usa la herramienta Write. Una sustitución de sed en AGENTS.md falló por el delimitador `#` → corregida con Edit.
- **Commit:** `feat(load): carga idempotente del CSV con resumen`
- **Siguiente paso exacto (F2 · HU-03):** `npm i @nestjs/jwt @nestjs/passport passport passport-jwt` (+ `@types/passport-jwt`). Crear `UsersModule` (`findByUsername`) y `AuthModule`: `POST /auth/login` con `LoginDto`, `GET /auth/login` deprecated (header `Deprecation: true`), JWT HS256 `{ sub, username, role }` con `JWT_EXPIRES_IN`, mensaje único "Usuario o contraseña inválidos". Luego `JwtAuthGuard` global + `@Public()` y `RolesGuard` + `@Roles()`.

## 2026-12-01 13:00–13:16 · F2 · Autenticación (HU-03)
- **Hecho:** `UsersModule`, `AuthModule` (POST y GET deprecated en `/auth/login`, `GET /auth/me`), JWT HS256 con `{ sub, username, role }` y `JWT_EXPIRES_IN`, `JwtAuthGuard` y `RolesGuard` globales con `@Public()` y `@Roles()`, `@CurrentUser()`. En `main.ts`: CORS restringido con `X-Jwt-Secret` permitido, `ValidationPipe` global e interceptor que descarta `token` del body. Sin Passport (I11).
- **Verificación con curl (16 casos):**
  - Login: admin → 200 con token HS256, payload con el rol y exp - iat = 8 h. GET deprecated → 200 con `Deprecation: true` y `Link`.
  - Errores de login: usuario inexistente y contraseña mala → el mismo 401 "Usuario o contraseña inválidos" y el mismo tiempo (~0,047 s, I12). Falta un campo → 400. Campo extra → 400. Campo `token` en el body → se ignora (200).
  - `/auth/me` → 401 sin token y con tokens manipulados, firmados con otro secreto (caso X-Jwt-Secret), `alg: none` o expirados; 200 con un token válido.
  - CORS: preflight desde :3001 con `x-jwt-secret` → permitido; desde otro origen → sin `Access-Control-Allow-Origin`.
  - `npm test` → 29/29.
- **Problemas:** TS1272 (los tipos usados en firmas con decoradores requieren `import type` con isolatedModules); tipo `StringValue` de `ms` para `expiresIn`. El 403 se verificó con tests unitarios; la prueba HTTP queda en F3.
- **Commits:** `feat(auth): login con JWT HS256 y guards globales…`, `feat(api): CORS restringido, ValidationPipe global…`, `test(auth): pruebas de login, JWT y permisos por rol`
- **Siguiente paso exacto (F3):** filtro global de excepciones en `src/common/filters/all-exceptions.filter.ts` (`{ statusCode, message, errorId, timestamp, path }`, detalle solo en el log, Prisma P2002 → 409 y P2025 → 404) + `stopAtFirstError` en la ValidationPipe. Después `CategoriesModule` y `ProductsModule`.

## 2026-12-01 14:17–14:26 · F3 · API de productos y categorías (HU-02 / HU-04)
- **Hecho:**
  - `AllExceptionsFilter` (D9) y `createValidationPipe` (un mensaje por campo y `errors` por campo).
  - `CategoriesModule`.
  - `ProductsModule` (DTOs con trim y mayúsculas, `ParseIdPipe`, mapper con fechas `YYYY-MM-DDTHH:mm:ssZ`, auditoría del servidor, 409 por la UNIQUE, 405 en `GET /:id/delete`).
  - `/health` (HU-E2) y `POST /load` con flag.
  - Tests de productos (41 en total).
- **Verificación:**
  - Smoke test con curl (script `smoke-products.sh` en el scratchpad de la sesión), 30 casos.
  - Consultas y errores de entrada: 401 sin token; admin y manager listan 108 productos; 404 para un id inexistente; 400 para `abc`, `0`, `1.5` y `99999999999`; 400 por campo para obligatorios, subcategoría de otra categoría, categoría inexistente, UPC numérico o de 11 dígitos y campo desconocido.
  - Escritura: 201 creando con auditoría falsa (se ignora) y `token` en el body; 409 por UPC duplicado (al crear y en PATCH); 403 del manager en POST, PATCH y DELETE; PUT 200 y PUT incompleto 400; PATCH parcial 200 y PATCH de categoría incoherente 400; 405 con `Allow: DELETE`; DELETE 204 y luego 404.
  - Con la BD detenida: `/products` responde 500 con un mensaje genérico y `errorId`, y el stack de Prisma solo aparece en el log con el mismo id; `/health` responde 503.
- **Problemas:**
  - El contenedor de Postgres apareció detenido (Exited 0, por fuera de la sesión) y la API se colgó al arrancar → se reinició con `docker compose up -d`; los datos persistieron en el volumen.
  - Para evitar procesos colgados, la API se arranca con un script con tiempo límite.
  - La ValidationPipe global convierte `:id` a número antes del pipe del parámetro (el mensaje mostraba NaN) → corregido.
  - Los ids de productos empiezan en 4 porque los INSERT de prueba de los CHECK consumieron la secuencia; no afecta.
- **Commits:** `feat(api): filtro global…`, `feat(categories)…`, `feat(products)…`, `test(products)…`, `feat(health)…`, `feat(load): POST /load opcional…`
- **Siguiente paso exacto (F4 · Front):** leer `web/node_modules/next/dist/docs/` (Next 16: App Router, client components, `cacheComponents`). Después crear `web/lib/api.ts` (cliente centralizado: `NEXT_PUBLIC_API_URL`, Bearer desde localStorage, 401 → limpiar la sesión y redirigir a `/login`, 403 → error tipado, `errors` por campo), `web/lib/auth.tsx` (contexto de sesión que decodifica el JWT para el rol) y la pantalla `/login`.

## 2026-12-01 15:06–15:18 · F4 · Front (HU-02, HU-03, HU-04, HU-E3)
- **Hecho:** leí la documentación de Next 16 incluida en el paquete (Cache Components, `useParams` con Suspense). Construí:
  - `lib/api.ts` (cliente HTTP centralizado, ApiError con errores por campo y errorId, 401 → descarta la sesión).
  - `lib/session.ts` y `lib/use-session.ts` (useSyncExternalStore).
  - `/login` y el layout protegido `app/(app)` con usuario, rol y logout.
  - `/products`: tabla, búsqueda, acciones por rol y eliminación con diálogo.
  - `/products/[id]` y el formulario `/products/new` y `/products/[id]/edit`, con selects dependientes y auditoría en solo lectura.
- **Verificación en Chrome** (build de producción, `next start`):
  - Login y sesión: sin sesión `/` lleva a `/login`; credenciales malas muestran "Usuario o contraseña inválidos"; el logout vuelve al login y `/products` ya no es accesible.
  - Manager: ve las 108 filas con las 6 columnas y solo "Ver", sin crear, editar ni eliminar; ve el detalle completo; en `/products/new` recibe un aviso de permisos.
  - Admin, formulario: enviar vacío marca los 3 obligatorios. Elegir LAC muestra 3 subcategorías y cambiar a BEB recarga las 4 de BEB y limpia la selección. Un UPC existente se detecta en el cliente. Un UPC creado por otro usuario después de cargar el formulario recibe el 409 de la API en el campo.
  - Admin, CRUD: el alta muestra el mensaje y el contador pasa a 110; la edición conserva la fecha de alta y actualiza la de modificación; en el borrado, Cancelar conserva la fila y Confirmar la quita (109) con mensaje.
  - Un token con firma falsa y `exp` futuro → la API responde 401 → `/login?reason=expired` con aviso.
  - Sin errores en la consola. Los datos de prueba se eliminaron (quedan 108).
- **Problemas:** las capturas de pantalla de la extensión de Chrome fallaban por timeout (ventana en segundo plano: 3 frames en 2 s, 0 mutaciones del DOM, así que no es un bucle de render) → la verificación se hizo por DOM y JavaScript. Next 16 mantiene ocultas en el DOM las pantallas visitadas (Activity), así que hay que interactuar con los elementos visibles. Un warning de lint por `window.location.assign` → la redirección ahora la hace ProtectedShell al detectar que no hay sesión.
- **Commits:** `feat(web): cliente HTTP centralizado, sesión y pantalla de login`, `feat(web): listado…`, `feat(web): detalle…`, `feat(web): formulario…`
- **Siguiente paso exacto (F5):**
  1. Servicio `api` en `docker-compose.yml` con healthcheck contra `/health` (HU-E2), solo si no complica el arranque local; si no, documentar el healthcheck.
  2. Test e2e opcional con supertest.
  3. Después F6: README final (Supuestos y decisiones, endpoints, ejemplo de login con curl, tests) y prueba en limpio con `docker compose down -v`.

## 2026-12-01 15:30–15:39 · F5 y F6 · Extras, README y prueba en limpio
- **Hecho:**
  - **HU-E2:** servicio `api` en `docker-compose.yml` (perfil `app`, `api/Dockerfile` node:22-alpine, entrypoint con migraciones y seed, `binaryTargets` de Prisma para musl) con healthcheck contra `/health`.
  - `configureApp` (`src/app.setup.ts`) compartido por `main.ts` y los tests.
  - 7 tests e2e con supertest.
  - README final (arranque, carga con la política por fila, variables, API y formato de error, front, pruebas, Docker, Supuestos y decisiones, estructura).
  - `ia/README.md` final y `ia/prompts/02-implementacion.md`.
- **Verificación:**
  - `docker compose --profile app up -d --build` → `prueba-upc-api (healthy)`; los logs muestran la migración, la carga 5/17/108/11/1/120 y el arranque, y `/health` responde ok.
  - `npm run test:e2e` → 7/7; `npm test` → 41/41.
  - **Prueba en limpio:** `docker compose down -v` (volumen borrado) → `git clone` del repo a una carpeta nueva → pasos del README tal cual: `docker compose up -d` (healthy) → `npm install` (genera Prisma) → `npm run db:migrate` (aplica `init`) → `npm run seed` (resumen exacto) → `npm run start:dev` y `web: npm install && npm run dev`.
  - Sobre el clon: smoke test de 30 casos OK; e2e 7/7; unitarios 41/41; los 4 CHECK presentes; ids de 1 a 108; CORS desde :3001 OK.
- **Problemas:** ninguno nuevo. Se limpiaron los datos de prueba (quedan 108 productos).
- **Commits:** `feat(docker): servicio api opcional con healthcheck…`, `test(api): pruebas e2e…`, `docs: README final…`, `docs(ia): cierre…`
- **Estado:** todo lo obligatorio (HU-01 a HU-04) y los extras (HU-E1, HU-E2, HU-E3) terminados y verificados.
- **Siguiente paso exacto:** push final por parte del candidato y envío del enlace del repositorio público antes de las 22:00 SV / 23:00 COL. Opcional para la defensa: repasar `ia/decisiones.md` y la sección "Supuestos y decisiones" del README.

## 2026-12-01 16:04 · Seguridad · Alertas de GitGuardian
- **Hecho:** el candidato analizó 3 alertas de GitGuardian y las clasificó como falsos positivos:
  - `'otro-secreto-cualquiera-123'` en `auth.service.spec.ts`: secreto ficticio del test de D3.
  - `'Admin123!'` en `load.service.ts`: credencial semilla del enunciado, guardada con bcrypt.
  - `'mala'` en `app.e2e-spec.ts`: contraseña incorrecta a propósito.

  Quedó documentado en la decisión I23, en una línea de "Supuestos y decisiones" del README y en `ia/prompts/03-gitguardian.md` (prompt textual). `ia/README.md` se actualizó con el nuevo prompt y el rango I1–I23.
- **No se hizo (a propósito):** no se cambió código ni se reescribió el historial. Mover los valores al `.env` no sirve, porque está versionado por requisito y solo movería la alerta.
- **Commit:** `docs(ia): documentar alertas de GitGuardian como falsos positivos`
- **Siguiente paso exacto:** el candidato marca las 3 alertas en GitGuardian como "test credential / false positive" (y las del `.env`, si aparecen), hace push y envía el enlace del repositorio antes de las 22:00 SV / 23:00 COL.

## 2026-12-01 17:45–17:57 · Ajustes de cierre (revisión externa con Claude en claude.ai)
- **Principio:** se entrega lo que el negocio necesita con estándares de seguridad, sin compatibilidad con los puntos inseguros del enunciado, y cada diferencia queda documentada para que el evaluador pruebe con el README y no con el PDF. El prompt textual está en `ia/prompts/04-ajustes-cierre.md`.
- **Hecho y verificado:**
  1. **D5 → opción A (I24):** `GET /auth/login` responde 405 con `Allow: POST` y no lee los parámetros; se quitaron `Deprecation`, `Link` y `exposedHeaders`. Curl con credenciales válidas en la URL → 405 sin token. Test unitario del controlador (2) y e2e actualizado.
  2. **D7 (I25):** token solo en el body → 401; con Bearer → 200; Bearer + `token` en el body → 201 (se descarta, sin 400). Nuevo e2e "token solo en el body → 401". El respaldo por body queda descartado.
  3. **Guía del README (I26):** sección 2 "Cómo probar la API (diferencias con el PDF)" con la tabla PDF → API → por qué y 17 pasos de curl ejecutados de verdad (salidas reales en el README).
  4. **Postman (I27):** `docs/postman_collection.json` (21 peticiones, `{{baseUrl}}`, el login guarda `{{token}}`). JSON válido y ejecución completa contra la API: 21/21 comprobaciones.
  5. **JWT_SECRET (I28):** 64 bytes aleatorios (128 hex) con `node:crypto`. Login con el secreto nuevo → 200; un token firmado con el anterior → 401. En el navegador, un token viejo guardado produjo 401 → `/login?reason=expired`: la rotación del secreto se maneja bien.
  6. **Flags de Next (I29):** quitados `cacheComponents` y `partialPrefetching` (no son experimentales en Next 16, pero no se usan) y los `Suspense` que solo exigían para `useParams`. Lint y build sin advertencias; detalle, edición y 404 probados en Chrome cargando la URL directamente.
- **Problema encontrado y corregido (I30):** al ejecutar la guía, el 405 de `GET /auth/login?…&password=…` devolvía `"path"` con la query string completa, y la contraseña también quedaba en el log de la API. El filtro ahora usa solo la ruta. Verificado: `"path":"/auth/login"`, 0 apariciones en el log y 2 tests nuevos del filtro.
- **Estado final:** API con lint 0, build OK, 45/45 unitarios y 8/8 e2e; web con lint 0 y build OK. Las referencias al GET deprecated que quedan son intencionadas (historial con su nota "Actualizado" y la explicación del cambio).
- **Commits:** `feat(auth)!: login solo por POST…`, `chore(env): JWT_SECRET aleatorio de 64 bytes`, `chore(web): quitar cacheComponents y partialPrefetching…`, `fix(api): no devolver ni registrar la query string…`, `docs: guía de pruebas…`, `docs: colección de Postman…`, `docs(ia): registrar el cambio de D5 y la decisión sobre D7`
- **Siguiente paso exacto:** push del candidato. GitGuardian puede alertar por el nuevo `JWT_SECRET` (alta entropía) → mismo criterio de I23. Después, enviar el enlace del repositorio antes de las 22:00 SV / 23:00 COL.

## 2026-12-01 18:43–19:15 · Triaje y aplicación de las auditorías
- **Hecho:**
  - Commit de los reportes y sus prompts.
  - 21 hallazgos + UX-01 aplicados, uno por commit, en el orden del triaje: B-01, B-02, B-04, B-05, F-03, F-04 → B-10, B-12, B-13, B-14, B-09, F-05, F-08, F-14, UX-01 → B-07, B-03, F-01, F-07, F-02.
  - Sección "Resolución" en cada reporte, I31–I33 en `decisiones.md`, README (413/429, guía pasos 18–19, límite de login, cabeceras, front, pruebas) y prompt textual `07-triaje-auditorias.md`.
- **Verificación final:**
  - API: lint 0, `tsc` OK, build OK, **73/73** unitarios, **13/13** e2e; seed → 5/17/108/11/1/120.
  - Web: lint 0, `tsc` OK, build OK.
  - Guía del README (19 pasos) ejecutada de nuevo con salidas reales; colección de Postman 21/21.
- **Problemas:**
  - `nest build` no falla con errores de tipos → `tsc --noEmit` en cada paso.
  - Las capturas de Chrome no funcionaban (ventana en segundo plano) → verificación por DOM, `elementFromPoint` y un iframe de 390 px. Al final volvieron a funcionar y se usaron en F-02.
  - Un cálculo de contraste incorrecto (`lab()` leído como RGB) se repitió bien.
  - Los heredocs de bash con comillas fallaban → scripts escritos con Write.
- **Pendiente de decisión del candidato:** I33 (mantener `connect-src` aunque bloquee Console Ninja en `next dev`).
- **Commits:** `1cad230` (reportes), `17fba40` B-01, `efe064e` B-02, `2ea43dc` B-04, `34809ae` B-05, `5792cd0` F-03, `cd3d48c` F-04, `0aa4244` B-10, `38d27a7` B-12, `b9e1c65` B-13, `74ae27a` B-14, `25e9825` B-09, `280d5e4` F-05, `3d77e18` F-08, `9eb006d` F-14, `7973f37` UX-01, `c4a9c7e` B-07, `e2bd26c` B-03, `121c5de` F-01, `5b8408c` F-07, `30a9d91` F-02 y `docs(ia): resolución del triaje de las auditorías`.
- **Siguiente paso exacto:** el candidato hace push y decide sobre I33. Congelamiento del código a las 22:30 COL; envío del enlace antes de las 22:00 SV / 23:00 COL.

## 2026-12-01 19:22 · Decisión sobre I33
- **Hecho:** el candidato confirmó mantener `connect-src` en la CSP del front aunque en `next dev` bloquee los logs de la extensión Console Ninja de VS Code. I33 pasa de "pendiente" a "Aceptada". No hay cambios de código: el README ya documenta el efecto (sección 9).
- **Commit:** `docs(ia): confirmar I33 (se mantiene connect-src)`
- **Siguiente paso exacto:** push del candidato y envío del enlace del repositorio antes de las 22:00 SV / 23:00 COL. Congelamiento del código a las 22:30 COL.

## 2026-12-01 19:48–20:03 · Verificación final desde GitHub y cierre
- **Hecho:** clon de GitHub (`bf82754`, igual que el local) siguiendo el README al pie de la letra.
- **Totales:**
  - api: lint 0, `tsc` OK, build OK, **73/73** unitarios (10 suites), **13/13** e2e (2 suites).
  - web: lint 0, build OK (con su comprobación de tipos); `tsc` suelto necesita antes `next typegen` o el build.
  - Seed 5/17/108/11/1/120.
  - Guía del README: 19/19 pasos según lo documentado (el bloque se extrajo del propio README).
  - Postman: 21/21.
  - Navegador: flujos de admin y manager completos (UX-01, búsqueda, CRUD, diálogo, logout, aviso por URL).
- **BD:** dejada como la deja el README (108/120/2, ids 1–108).
- **Documentación:**
  - ia/README: sesiones 00–08, auditorías en sesiones nuevas e independientes, I1–I34.
  - D13 actualizada, I34 y README sección 10 (limitaciones y producción).
  - Prompt textual `08-verificacion-final.md` con el resultado.
- **Observaciones pendientes de decisión (sin tocar código):**
  1. Script `typecheck` para el front.
  2. Aclarar en la guía que los ids cambian.
  3. Pasos 18 y 19 en Postman.
  4. No renderizar el diálogo para el manager.
- **Commits:** `0638460 docs: limitaciones conocidas y recomendaciones para producción`, `docs(ia): verificación final y cierre`.
- **Siguiente paso exacto:** push del candidato y respuesta al correo con el enlace del repositorio antes de las 22:00 SV / 23:00 COL.

## 2026-12-01 20:11–20:18 · Decisiones sobre las observaciones de la verificación final
- **Hecho (un commit por punto):**
  1. Script `typecheck` en web (`next typegen && tsc --noEmit`) y en api (`tsc --noEmit`) + README → `9dfb221`. Verificado en un clon limpio sin build previo: exit 0 en los dos; con un error de tipos a propósito, exit 2.
  2. La nota de la guía aclara que los ids de los productos creados cambian (el 122 es un ejemplo) → `fe1ffdc`.
  3. Pasos 18 (413) y 19 (429, al final, con la advertencia de 60 s) en la colección de Postman → `4946645`. JSON válido, 23 peticiones, orden 1–19 igual que la guía y ejecución completa sin fallos.
- **Observación revisada y descartada (punto 4):** el `<dialog>` de confirmación (F-02) está en el DOM aunque cerrado cuando el usuario es manager. El candidato lo descartó: es invisible (`display: none`), queda fuera del árbol de accesibilidad y no es alcanzable, y la autorización real la aplica la API (403). No se cambia código.
- **Documentación:** la conversación quedó en `ia/prompts/08-verificacion-final.md` (sección de observaciones).
- **Commit:** `docs(ia): decisiones sobre las observaciones de la verificación final`
- **Siguiente paso exacto:** push del candidato y respuesta al correo con el enlace del repositorio antes de las 22:00 SV / 23:00 COL.
