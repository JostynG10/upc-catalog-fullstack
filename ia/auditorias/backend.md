# Auditoría del backend (`api/`) — 2026-12-01

Revisor: Claude Code (Opus 5.5) en una sesión de solo lectura. Prompt: [`ia/prompts/05-auditoria-backend.md`](../prompts/05-auditoria-backend.md).
Commit auditado: `a566ea6`. Alcance: `api/` completo y el servicio `api` de `docker-compose.yml`.

## Verificación ejecutada

| Comando | Resultado |
|---|---|
| `npm test` | 8 suites, **45/45** OK (1,9 s) |
| `npm run test:e2e` (BD arriba y con la carga hecha) | **8/8** OK |
| `npx eslint "{src,apps,libs,test}/**/*.ts"` (sin `--fix`; ver B-12) | 0 errores, 0 advertencias |
| `npm run build` | OK |
| BD: `pg_constraint` y conteos | Los 4 CHECK propios presentes; `products`=108; `raw_productos`: loaded 108 / rejected 11 / duplicate 1; 1 migración aplicada |
| Unos 35 curl contra `node dist/main` (API levantada solo para la prueba y detenida después) | Resultados citados en cada hallazgo. Solo hubo escrituras que fallaron (400/403/409): **no se modificó ningún dato** |

## Resumen ejecutivo

1. El backend cumple los criterios de HU-01 a HU-04 y de HU-E1/HU-E2. Cada desviación del PDF es una corrección de seguridad intencional y documentada (D1–D14, I24–I30), bien implementada y verificada con curl.
2. La seguridad es sólida para una prueba técnica: solo se acepta HS256, el secreto vive solo en el servidor, hay un mensaje único con tiempo constante en el login (medido: 0,047 s exista o no el usuario), CORS restringido, filtro de errores con `errorId` y sin fugas en el log. Falta limitar los intentos de login (B-03).
3. El hallazgo más relevante es de **correctitud de la carga**: si un UPC se edita desde la API, la recarga vuelve a crear el producto original y lo duplica. Con el perfil Docker (`RUN_SEED=true` y `restart: unless-stopped`) esto pasa en cada reinicio (B-01).
4. Hay dos fallos pequeños en el manejo de entrada, comprobados con curl: un body de más de 100 KB devuelve **500** en lugar de 413 (B-02), y `/products/1e2`, `/products/0x10` y `/products/1.0` se aceptan como ids válidos (B-04).
5. No hay hallazgos críticos ni altos. Las correcciones recomendadas antes de entregar (B-01, B-02, B-04, B-05, B-10, B-12, B-13, B-14) suman unos 75 minutos y tienen poco riesgo. B-03 es opcional.

### Calificación por área (1–10)

| Área | Nota | Comentario |
|---|---|---|
| Cumplimiento funcional (HU-01..04, E1, E2) | **9** | Todo cubierto. Cada desviación está justificada. Falta un endpoint de productos por subcategoría (B-19), aunque el modelo lo soporta. |
| Seguridad | **8** | Muy bien en JWT, roles, errores y enumeración. Sin rate limiting ni cabeceras de seguridad. |
| Correctitud | **7,5** | La carga es determinista y transaccional, pero la idempotencia tiene un hueco (B-01). También fallan el 413 (B-02), el alias de ids (B-04) y la semántica de PUT (B-05). |
| Arquitectura y calidad | **8,5** | Módulos limpios, planificador puro y testeable, guards globales y mapper explícito. Duplicaciones mínimas. |
| Base de datos | **9** | `char(12)` + CHECK + UNIQUE, FK `RESTRICT`, índices en las FK, `timestamptz(0)` y migración reproducible con CHECK escritos a mano. |
| Pruebas | **7** | Buena cobertura de reglas y de la carga. No hay tests del `JwtAuthGuard` (token expirado, firma ajena, `alg: none`) ni de la idempotencia contra la BD. |
| Operación (README, .env, Docker, /health) | **8** | Arranque documentado y probado desde cero. `/health` con timeout. El Dockerfile es básico y `api/README.md` es el de la plantilla de Nest. |

## Cumplimiento de criterios de aceptación

| HU / # | Criterio (resumen) | ¿Cumple? | Dónde |
|---|---|---|---|
| HU-01 #1 | Categoría → subcategorías; subcategoría → productos y categoría | Sí (modelo) | `schema.prisma:27-65` (FK + índices). API: `GET /categories/:code/subcategories` (`categories.service.ts:27`). No hay endpoint de productos por subcategoría (B-19). |
| HU-01 #2 | Un producto pertenece a una sola subcategoría | Sí | `products.subcategory_code NOT NULL` + FK (`migration.sql:29,90`). La categoría se deriva, así que no puede haber incoherencia. |
| HU-01 #3 | Todas las filas "tal como vienen" | Sí | `raw_productos` con `raw_line` literal y estado por fila (`load.service.ts:110-169`, I4). 120/120 filas guardadas. |
| HU-01 #4 | Resumen de la carga | Sí | `LoadService.formatSummary` (`load.service.ts:77`) e impresión en `seed.ts:33`. Ver B-09 sobre qué cuenta. |
| HU-01 #5 | Re-ejecutar no duplica | **Parcial** | Upserts por `upcCode` y `line_number` (`load.service.ts:95-167`). Falla si el UPC se editó desde la API (B-01). |
| HU-01 #6 | Usuarios semilla listos | Sí | `seedUsers` (`load.service.ts:172`), bcrypt, sin restablecer la clave (I10). |
| HU-01 DoD | Migraciones, comando documentado, relaciones en la BD | Sí | `prisma/migrations/…_init`, `npm run seed`, FK. |
| HU-02 #1 | Listado con todos los campos | Sí | `GET /products` → `toProductResponse` (`product.mapper.ts:28`). |
| HU-02 #2 | Detalle | Sí | `GET /products/:id` (`products.controller.ts:40`). |
| HU-02 #3 | 404 si el id no existe (consultar, editar, eliminar) | Sí | `findOrFail` + P2025 → 404 (`products.service.ts:110,167`). Curl: PATCH a 999999 → 404. |
| HU-02 #4 | Obligatorios → 400 indicando el campo | Sí | `CreateProductDto` + `errors: {campo: mensaje}` (`validation.pipe.ts:40`). Curl con `{}` → 3 campos. |
| HU-02 #5 | UPC duplicado → aviso | Sí (D10) | UNIQUE → P2002 → 409 con `errors.upcCode` (`products.service.ts:160`). Curl: `" 731135748917 "` → 409 (el trim funciona). |
| HU-02 #6 | La subcategoría pertenece a la categoría | Sí | `assertClassification` (`products.service.ts:123`), también en PATCH parcial (I15). |
| HU-02 #7 | Auditoría enviada por el front | Desviación intencional (D11/I14) | `@Allow()` en el DTO (`create-product.dto.ts:62-65`); la fija el servidor. |
| HU-02 #9 | Token en el body | Desviación intencional (D7/I25) | `StripBodyTokenInterceptor`; e2e "token solo en el body → 401". |
| HU-02 #10 | Mensaje técnico completo | Desviación intencional (D9) | `AllExceptionsFilter` con `errorId`. |
| HU-02 DoD | Fechas `YYYY-MM-DDTHH:mm:ssZ` | Sí | `toIsoUtcSeconds` + `timestamptz(0)` + `nowUtcSeconds`. |
| HU-03 #1 | Login → `{accessToken}` HS256 con el rol | Sí, por POST (D3/D5 opción A) | `auth.controller.ts:28-34`, `auth.module.ts:17-25`. `GET` → 405. |
| HU-03 #2 | 401 que distingue la causa | Desviación intencional (D6) | Mensaje único y hash de relleno (`auth.service.ts:14,29`). |
| HU-03 #3 | Sin token o token inválido → 401 | Sí | `JwtAuthGuard` global. Curl: sin token, `alg: none` y Bearer mal formado → 401. |
| HU-03 #4 | Front envía el token y `X-Jwt-Secret` | Parte API: sí | `X-Jwt-Secret` está en `allowedHeaders` y se ignora (T6). |
| HU-03 #5 / HU-04 #4 | Manager escribe → 403 | Sí | `@Roles(Role.admin)` + `RolesGuard` global; e2e POST/PUT/DELETE → 403. |
| HU-03 DoD | El token no expira | Desviación intencional (D4) | `JWT_EXPIRES_IN=8h`. |
| HU-04 #1/#2 | El manager consulta listado y detalle | Sí | `@Roles(admin, manager)` en los GET. |
| HU-E1 | Jest: obligatorios, UPC único, login, roles | Sí | `create-product.dto.spec.ts`, `products.service.spec.ts` (P2002), `auth.service.spec.ts`, `roles.guard.spec.ts`. |
| HU-E2 | `/health` con API y BD + healthcheck en compose | Sí | `health.controller.ts` (SELECT 1 con un límite de 2 s, 503) y `docker-compose.yml:61-66` (perfil `app`). |

## Hallazgos

Ordenados por severidad. No hay hallazgos **críticos** ni **altos**.

| ID | Severidad | Área | Archivo:línea | Problema | Impacto | Propuesta concreta | Esfuerzo (min) | ¿Aplicar antes de la entrega? |
|---|---|---|---|---|---|---|---|---|
| B-01 | Media | Correctitud / carga | `api/src/load/load.service.ts:119-133` | El producto se busca para el upsert por `upcCode` con `update: {}`. Si un admin cambia el UPC de un producto cargado (p. ej. el de la línea 5), la recarga no lo encuentra por el UPC original y **crea otro producto** con los datos del CSV. Queda el mismo artículo dos veces. I9 solo documenta el caso del producto borrado, no el del UPC editado. | Contradice HU-01 #5 ("la información no se duplica"). Con el perfil Docker (`RUN_SEED: "true"`, `restart: unless-stopped`, `docker-compose.yml:47-53`), cada reinicio del contenedor duplica los productos editados y revive los borrados. | En `persistRawRows`, leer antes las filas de `raw_productos` existentes (`findMany({ select: { lineNumber, loadStatus } })`). Si la línea ya figuraba como `loaded`, no se crea el producto: se conserva el `productId` actual (que será `null` si se borró). Así se respetan tanto las ediciones como los borrados. Añadir un e2e: cargar, cambiar el UPC por la API, recargar y comprobar que siguen 108. Actualizar I9. | 25 | **Sí**: es la regla de negocio explícita de HU-01 y es fácil de preguntar en la defensa. Como mínimo, documentarlo en I9 y en el README. |
| B-02 | Media | Manejo de errores | `api/src/common/filters/all-exceptions.filter.ts:71-111` | El filtro solo reconoce `HttpException` y los errores de Prisma. Los de body-parser (`PayloadTooLargeError`, `status: 413`, `type: 'entity.too.large'`) acaban en la rama de 500. **Comprobado:** un POST /products de 200 KB → `500 "Ocurrió un error inesperado…"` y en el log `ERROR … → 500: request entity too large` con el stack. | Un error del cliente se reporta como fallo del servidor: es un falso 500 que dispararía alertas y no le dice al cliente qué corregir. Además, cualquier anónimo puede llenar el log de stacks con `POST /auth/login`. | Antes del `return 500`, si `exception` tiene `status`/`statusCode` numérico entre 400 y 499 (los errores `http-errors` de body-parser), usar ese código con un mensaje fijo (`413 → "El cuerpo de la petición es demasiado grande"`, otros → `"Petición inválida"`). Añadir `413: 'Payload Too Large'` a `reasonPhrase` y un test unitario del filtro. | 10 | **Sí**: el cambio está acotado al filtro y "validaciones y manejo de errores" pesa un 10 % de la nota. |
| B-03 | Media | Seguridad | `api/src/auth/auth.controller.ts:28-34` | No hay ningún límite de intentos. **Comprobado:** 30 logins fallidos seguidos → 30 respuestas 401 y ninguna 429. | Fuerza bruta o *credential stuffing* contra `POST /auth/login`. Las contraseñas semilla son públicas (PDF), así que en una instalación real sería lo primero que se ataca. bcrypt (cost 10) frena, pero no basta. | `@nestjs/throttler` v6 (compatible con Nest 11): `ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }])` y `@UseGuards(ThrottlerGuard)` o `@Throttle` **solo en el login**, para no afectar al front. El 429 ya pasa por el filtro. | 20 | **Opcional.** Es una dependencia nueva a última hora. Si no se aplica, añadir una línea en "Supuestos y decisiones" ("en producción: rate limiting en el login / WAF"). |
| B-04 | Baja | Validación de entrada | `api/src/common/pipes/parse-id.pipe.ts:14-19` (+ `validation.pipe.ts:38`) | El `ValidationPipe` global con `transform: true` se ejecuta **antes** que `ParseIdPipe` y convierte `:id` con `+value`. **Comprobado:** `/products/1e2` → producto 100, `/products/0x10` → 16, `/products/1.0` → 1, `/products/%205` → 5. La rama `typeof value === 'string' && /^\d+$/` nunca se ejecuta: es código muerto. | Ids ambiguos: varias URL apuntan al mismo recurso (rompe cachés y logs por URL) y la validación no hace lo que dice su comentario. No tiene impacto de seguridad. | Validar el valor original: crear `@ProductId()` con `createParamDecorator` que lea `req.params.id` (los decoradores propios no pasan por el `ValidationPipe` global) y aplicarle la regex `^\d+$` y el rango. Otra opción: tipar el parámetro como `string` en el controlador para que el pipe global no lo convierta. Añadir casos `1e2`/`0x10` en un test. | 15 | **Sí**: es barato y demuestra criterio sobre el orden de los pipes en Nest. |
| B-05 | Baja | Correctitud / API | `api/src/products/products.service.ts:73-81` | PUT (`replace`) y PATCH comparten `update()`. En un PUT sin `upcDescription`, `dto.upcDescription === undefined` **conserva** la descripción anterior, así que el PUT se comporta como un PATCH para ese campo. | Rompe la semántica de reemplazo completo que documentan el controlador (`products.controller.ts:55`) e I15. Un cliente que quiera borrar la descripción con PUT no puede hacerlo omitiéndola. | Hacer que `replace()` llame a `update(id, { ...dto, upcDescription: dto.upcDescription ?? null }, user)`, o pasar un flag `mode: 'replace' \| 'patch'`. Añadir un test unitario. | 10 | **Sí**: es un cambio de una línea y se puede defender en vivo. |
| B-06 | Baja | Seguridad / auth | `api/src/auth/guards/jwt-auth.guard.ts:43-52` | El guard confía en el payload firmado (`role`, `username`) sin consultar la BD. Si se borra un usuario o se le cambia el rol, su token sigue valiendo hasta 8 h. | No hay administración de usuarios (está fuera del alcance) ni revocación. Para un catálogo interno el riesgo es bajo, pero es la pregunta típica sobre los JWT sin estado. | Opción A: `findUnique({ where: { id: sub } })` en el guard (1 consulta por petición) y usar el rol de la BD. Opción B: columna `token_version` en `users` incluida en el JWT. Documentar la elección. | 15 | **No**: fuera del alcance y añade una consulta por petición. Basta con saber explicarlo (pregunta 3). |
| B-07 | Baja | Pruebas | `api/src/auth/guards/` (sin `jwt-auth.guard.spec.ts`), `api/test/app.e2e-spec.ts` | Faltan tests de: `JwtAuthGuard` (expirado, firmado con otro secreto, `alg: none`, `Basic`/Bearer mal formado, ruta `@Public`), `ParseIdPipe`, `StripBodyTokenInterceptor`, `/health` → 503 y la **idempotencia real contra la BD** (solo se prueba el planificador puro). El e2e corre sobre la BD de desarrollo (la del `.env`) y depende de que la carga ya se haya hecho. | HU-03 #3 ("token inválido → 401") no tiene ningún test automático, solo pruebas con curl. B-01 habría salido con un test de doble carga. | 1) `jwt-auth.guard.spec.ts` con `JwtService` real y 5 casos (15 min). 2) e2e: `LoadService.run()` dos veces → mismos conteos en la BD (10 min). 3) A medio plazo, una BD de test aparte (`DATABASE_URL` en `jest-e2e`). | 25–40 | **Sí, el 1)**: es un spec aislado y sin riesgo. El resto no. |
| B-08 | Baja | Auth / UX | `api/src/auth/auth.service.ts:28` | El usuario se compara exacto (solo `trim`). **Comprobado:** `ADMIN@prueba.local` + la contraseña correcta → 401. | Los usuarios son emails, que en la práctica no distinguen mayúsculas. Un evaluador que escriba con mayúscula verá "credenciales inválidas". | Aplicar `toLowerCase()` en el login y en `seedUsers` (o una columna `citext`). | 5 | Opcional. |
| B-09 | Baja | Correctitud / carga | `api/src/load/load.service.ts:189-208` | El resumen sale del **plan**, no de la BD. En una recarga imprime `productos=108` aunque no se haya insertado nada (o aunque se hayan recreado productos borrados). | El criterio HU-01 #4 pide los "registros cargados". El número es el de filas válidas del CSV, no el de inserciones. Puede confundir al defender la idempotencia. | Contar las inserciones reales (p. ej. con un `exists` previo por UPC) y mostrar `productos=108 (nuevos=0)`, o aclararlo en el README: "productos = filas válidas del CSV presentes en el catálogo". | 5 (doc) / 20 (código) | **Sí, solo la nota en el README**. |
| B-10 | Baja | Seguridad / cabeceras | `api/src/app.setup.ts:11-30` | Sin cabeceras de seguridad. **Comprobado:** todas las respuestas llevan `X-Powered-By: Express`, sin `X-Content-Type-Options`, etc. | Delata el framework. El impacto en una API JSON es menor, pero es lo primero que miran los escáneres. | Mínimo: `app.getHttpAdapter().getInstance().disable('x-powered-by')`. Completo: `helmet()` (otra dependencia). | 2 / 10 | **Sí, la línea mínima**. |
| B-11 | Baja | Operación / Docker | `api/Dockerfile:3-23`, `docker-compose.yml:47-53` | Imagen de una sola etapa con devDependencies, ejecutada como `root`. `COPY . .` después de `npm ci` invalida la caché en cada cambio. El entrypoint hace la carga en **cada** arranque (amplifica B-01). | Imagen pesada y sin mínimo privilegio. Para un perfil opcional de la prueba es aceptable. | Multi-stage (`builder` → `runtime` con `npm ci --omit=dev` + CLI de Prisma), `USER node`, y en compose `RUN_SEED` solo en el primer arranque o documentar que la carga es idempotente. | 20 | **No**: es opcional y funciona. Mencionarlo en la defensa como mejora. |
| B-12 | Nit | Herramientas | `api/package.json:15` | `"lint": "eslint … --fix"`: el script de lint **modifica archivos**. AGENTS.md y el README lo presentan como verificación. | En CI o en una revisión, "ejecutar el lint" reescribe código en silencio. | `"lint": "eslint \"{src,apps,libs,test}/**/*.ts\""` y `"lint:fix": "… --fix"`. | 2 | **Sí**. |
| B-13 | Nit | Documentación | `api/README.md` | Es el README de la plantilla de Nest (logos, badges, donaciones y un `circleci … token=abc123def456`). | Ruido para el evaluador y contradice el cuidado del README raíz. | Sustituirlo por 5 líneas que remitan al README raíz (o borrarlo). | 2 | **Sí**. |
| B-14 | Nit | Seguridad / higiene | `api/src/products/products.controller.ts:88-98` | `rejectDeleteViaGet` incluye en el mensaje el `:id` sin validar. **Comprobado:** `/products/%3Cscript%3E/delete` → `"Use DELETE /products/<script>"`. | Es JSON y React escapa el contenido, así que no hay XSS, pero devolver la entrada sin validar es un mal patrón (y los escáneres lo marcan). | Aplicar `ParseIdPipe` al parámetro o usar un mensaje fijo: `"Use DELETE /products/:id"`. | 3 | **Sí**. |
| B-15 | Nit | Correctitud / auditoría | `api/src/products/products.service.ts:84-95` | `PATCH {}` (body vacío) actualiza `updatedDate` y `modifiedBy` aunque no cambie nada. | La auditoría registra modificaciones que no ocurrieron. | Si el DTO no trae ningún campo de negocio → 400 "Nada que actualizar", o devolver el producto sin escribir. | 5 | No. |
| B-16 | Nit | Calidad | `api/src/auth/auth.service.ts:14` y `api/src/load/load.service.ts:14` | El coste de bcrypt (10) está repetido en dos constantes. El hash de relleno de I12 solo da tiempo constante si su coste coincide con el de los hashes reales. | Si alguien sube `BCRYPT_ROUNDS` a 12, la protección contra la enumeración por tiempo deja de funcionar sin que falle ningún test. | Exportar `BCRYPT_ROUNDS` desde un único módulo (p. ej. `users/password.ts`) y usarlo en los dos sitios. | 5 | No (opcional). |
| B-17 | Nit | Seguridad | `api/src/auth/dto/login.dto.ts:14` | `password` admite 255 caracteres, pero bcrypt solo usa los primeros 72 bytes. | Dos contraseñas largas con el mismo prefijo de 72 bytes son equivalentes. Es irrelevante con las contraseñas actuales. | `@MaxLength(72)` o documentarlo. | 2 | No. |
| B-18 | Nit | Tipado | `api/tsconfig.json:17-21` | `strictNullChecks` y `noImplicitAny` están activos, pero no `strict: true` (falta `strictPropertyInitialization`, `useUnknownInCatchVariables`…). | Poco impacto: el código ya usa `!` en los DTO y `unknown` en los `catch`. | `"strict": true` y corregir lo que aparezca. | 10 | No (riesgo a última hora). |
| B-19 | Nit | Funcional | `api/src/products/products.controller.ts:34-38` | No hay forma de listar los productos de una subcategoría desde la API (HU-01 #1 lo cumple el **modelo**, que es lo que pide el criterio). | Si el entrevistador pregunta "¿cómo veo los productos de LAC-LEC?", la respuesta es "en la BD o en el front filtrando". | `GET /products?subCategoryCode=LAC-LEC` (filtro opcional en `findAll`, que usa el índice `products_subcategory_code_idx`). | 15 | No: el criterio se refiere al modelo. Tenerlo pensado como posible **cambio en vivo**. |
| B-20 | Nit | Carga | `api/src/load/load.service.ts:163-167` | `raw_productos` usa `line_number` como clave. Si el CSV cambiara (filas insertadas), las líneas se desalinearían y quedarían filas huérfanas al final. | Ninguno con el CSV oficial, que es fijo. | Guardar el hash del archivo o vaciar `raw_productos` dentro de la transacción antes de reinsertar. | 10 | No. |

**Decisiones cuestionadas (con argumentos, no como bugs):**
- **I9 (idempotencia "crear si no existe"):** es la decisión correcta para no pisar las ediciones, pero la implementación usa el UPC como identidad del producto, y el UPC es **editable**. La identidad estable de una fila del CSV es su `line_number` (ya guardado en `raw_productos`), así que esa es la clave a usar para decidir si se vuelve a crear (B-01).
- **D14 + I9:** `POST /load` está apagado por defecto (bien). Si se activa, cualquier anónimo puede **resucitar productos borrados**. Con el arreglo de B-01 dejaría de pasar.
- **I8 (relación subcategoría → categoría por mayoría):** está bien razonada y es determinista. El empate por "primera aparición" depende del orden del archivo; conviene decirlo si preguntan.

## Lo que está bien hecho (para defenderlo)

- **Modelo de datos:** `upc_code char(12)` + `CHECK ^[0-9]{12}$` + `UNIQUE` (D1). La categoría **se deriva** de la subcategoría, así que la regla "la subcategoría pertenece a la categoría" no puede romperse en la BD. Hay FK `ON DELETE RESTRICT`, índices en las FK, `CHECK updated_date >= date_added` y CHECK de mayúsculas. Los CHECK están escritos a mano en la migración y comprobados en `pg_constraint`.
- **Carga separada en capas:** `csv-parser` (I/O) → `csv-row.validator` (por fila) → `load-planner` (**función pura y determinista**, testeada con el CSV real: 108/11/1) → `LoadService` (persistencia en **una transacción**). `raw_productos` guarda la línea literal (I4) y cumple "no perder ningún registro" sin meter basura en el catálogo.
- **Fechas:** `parseIsoUtcSeconds` rechaza `2026-02-30` comparando el resultado con el original (`new Date` lo "corregiría" en silencio). Se usa `timestamptz(0)` y `nowUtcSeconds()` y la salida siempre tiene la forma `YYYY-MM-DDTHH:mm:ssZ`.
- **Auth:** el `JwtAuthGuard` es propio y no usa Passport (I11): solo HS256 en `signOptions` y en `verifyOptions` (comprobado: `alg: none` → 401). El secreto solo está en el servidor, con 128 hex validados por Joi (`min(16)`). Los guards son globales y **seguros por defecto** (todo exige token salvo lo marcado con `@Public`), en orden 401 → 403. El login responde lo mismo **y tarda lo mismo** exista o no el usuario (medido: 0,047 s en los dos casos). El login lleva `Cache-Control: no-store`.
- **Errores:** contrato uniforme `{statusCode,error,message,errors?,errorId,timestamp,path}`. Las respuestas no incluyen el stack, el SQL ni la query string (I30; comprobado que el log no contiene contraseñas). P2002 → 409 y P2025 → 404 se traducen en el servicio, y el filtro hace de red de seguridad.
- **Validación:** `whitelist` + `forbidNonWhitelisted` + `stopAtFirstError`, con mensajes en español por campo. Un intento de inyección NoSQL (`{"username":{"$ne":1}}`) → 400. Un UPC numérico → 400, porque debe llegar como texto. Con espacios, el `trim` hace que el duplicado se detecte (409).
- **Unicidad sin condición de carrera:** la garantía la da la restricción `UNIQUE`, que el servicio traduce a 409 (D10). No se consulta antes de insertar.
- **CORS:** el origen está en una lista blanca (comprobado: con `Origin: http://evil.com` el preflight no devuelve `Access-Control-Allow-Origin`). `X-Jwt-Secret` está en `allowedHeaders` para no romper a un cliente que lo envíe (T6).
- **Configuración:** el `.env` se valida con Joi al arrancar (la API no arranca si falta algo). Hay un solo `.env` y `configureApp` se comparte entre `main.ts` y el e2e, así que los tests ejercitan la misma configuración que producción.
- **`/health`:** `SELECT 1` con un límite de 2 s, 503 si la BD no responde, público y sin datos sensibles. Se usa en el healthcheck del compose.
- **Calidad:** lint sin advertencias, build limpio, 45 tests unitarios + 8 e2e verdes, nombres en inglés y comentarios que citan la decisión (D#/I#) que justifica cada desviación.

## 5 preguntas difíciles para la defensa

**1. "Ejecuto la carga, cambio el UPC de un producto desde la API y vuelvo a ejecutar la carga. ¿Qué pasa?"**
> Respuesta honesta, si no se aplicó B-01: "La recarga busca el producto por UPC. Como ya no encuentra el original, lo vuelve a crear y el artículo queda duplicado. Lo detectamos en la auditoría. La corrección es usar como identidad la fila del CSV (`line_number` en `raw_productos`) y no el UPC, que es editable: si esa línea ya se cargó una vez, no se recrea, y eso respeta tanto las ediciones como los borrados." Si se aplicó: explicar exactamente eso y enseñar el test de doble carga.

**2. "¿Por qué no guardaste el UPC como número si el PO lo pidió para ahorrar espacio y buscar más rápido?"**
> "Un `bigint` ocupa 8 bytes y `char(12)` unos 13, una diferencia irrelevante con 108 filas o con millones. La búsqueda va por un índice B-tree `UNIQUE` en los dos casos, así que la velocidad es la misma. Lo decisivo es que un tipo numérico **pierde los ceros a la izquierda**: el Id 102 (`010433218194`) y el 103 (`10433218194`) colisionarían. Además, un UPC es un identificador, no una cantidad: nunca se suma. El `CHECK ^[0-9]{12}$` da la garantía de formato que se buscaba con el tipo numérico."

**3. "Tu JWT dura 8 horas. Si despido a un admin ahora mismo, ¿cuánto tiempo puede seguir borrando productos?"**
> "Hasta que expire el token, como mucho 8 h, porque el guard confía en el rol firmado y no consulta la BD. Lo acepté porque la administración de usuarios está fuera del alcance. En producción usaría tokens de acceso cortos (5–15 min) con *refresh token* revocable, o una `token_version` por usuario que el guard compare. Esto último cuesta una consulta por petición, que con el índice de la PK es despreciable." (B-06)

**4. "Dos administradores crean a la vez un producto con el mismo UPC. ¿Qué garantiza que no quede duplicado?"**
> "La restricción `UNIQUE` de PostgreSQL, no el código. No consultamos antes de insertar, porque eso sería un *check-then-act* con condición de carrera: los dos INSERT compiten, uno gana y el otro recibe la violación P2002, que `translateWriteError` convierte en 409 con `errors.upcCode`. El aviso del front con el listado es solo ayuda de UX (D10). Lo mismo vale para el PUT que cambia un UPC a uno existente."

**5. "Tu filtro dice que nunca devuelves un 500 con detalles. ¿Qué pasa si te mando un body de 1 MB? ¿Y cómo encuentra soporte un error concreto?"**
> Si no se aplicó B-02: "Body-parser lanza un `PayloadTooLargeError` que no es una `HttpException` y el filtro lo trata como 500 genérico. No filtra información, pero el código es incorrecto. La corrección es respetar el `status` 4xx de los errores `http-errors` → 413." Para soporte: "Cada respuesta de error lleva un `errorId` UUID que también se escribe en la línea del log, con el stack cuando es un 5xx. Soporte busca ese id en los logs: tiene el detalle técnico completo sin que el cliente vea el SQL ni el esquema. Además, el log no incluye la query string, para que no aparezcan credenciales enviadas en la URL (I30)."

## Plan sugerido antes de congelar (≈75 min, en este orden)

1. B-12, B-13, B-14, B-10 (mínimo): ≈10 min, sin riesgo.
2. B-02 (filtro 413) + test: 10 min.
3. B-05 (PUT) + test: 10 min.
4. B-04 (`@ProductId`) + test: 15 min.
5. B-01 (idempotencia por `line_number`) + e2e de doble carga + actualizar I9: 25–30 min.
6. B-09: una línea en el README.
7. Si queda tiempo: B-07 (spec del guard) y B-03 (throttler en el login) o su nota en "Supuestos y decisiones".

Después de cada paso: `npm run build`, `npm test`, `npm run test:e2e`, y una entrada en `ia/bitacora.md` / `ia/decisiones.md` según AGENTS.md.

## Resolución

Triaje del candidato (prompt [`07-triaje-auditorias.md`](../prompts/07-triaje-auditorias.md)), aplicado el 2026-12-01 entre las 18:43 y las 19:15 (hora Colombia), un commit por hallazgo. Después de cada uno se ejecutaron lint, `tsc --noEmit`, build, tests unitarios y e2e. Estado final de `api/`: lint 0, **73/73** unitarios y **13/13** e2e.

| ID | Estado | Commit | Nota |
|---|---|---|---|
| B-01 | aplicado | `17fba40` | La identidad de la recarga es `raw_productos.line_number`: si la línea ya se cargó, no se recrea el producto (se respetan los UPC editados y los productos borrados). e2e de doble carga con el UPC editado → siguen 108; se comprobó que **falla con el código anterior**. I9 actualizada. |
| B-02 | aplicado | `efe064e` | Los 4xx de http-errors se respetan con un mensaje fijo: 200 KB → **413** (antes 500) y sin `ERROR` en el log. Tests del filtro: 413, 415 y 503 → 500. |
| B-03 | aplicado | `e2bd26c` | `@nestjs/throttler` 6.8.0 **solo** en `POST /auth/login`: 10 intentos por minuto y por IP → 429 con `Retry-After` y el formato de error de la API. e2e en un archivo aparte (instancia propia) para no afectar a los demás e2e. |
| B-04 | aplicado | `2ea43dc` | `@RawParam` + `ParseIdPipe` sobre el texto original: `1e2`, `0x10`, `1.0`, `%205` → 400. 14 casos unitarios + e2e. |
| B-05 | aplicado | `34809ae` | `ProductsService.replace()`: en PUT, una `upcDescription` omitida queda en `null`; PATCH la conserva. 2 tests. |
| B-06 | no aplicado | — | Mejora futura: revocación de tokens (`token_version` o rol leído de la BD). La administración de usuarios está fuera del alcance y añadiría una consulta por petición. |
| B-07 | aplicado | `c4a9c7e` | Solo `jwt-auth.guard.spec.ts` (9 casos: válido, expirado, otro secreto, `alg: none`, sin header, Basic, Bearer vacío, no-JWT y `@Public`). El resto de B-07 (interceptor, `/health` 503 en tests, BD de test aparte) queda como mejora futura. |
| B-08 | no aplicado | — | Mejora futura: usuario sin distinguir mayúsculas (`toLowerCase`/`citext`). Las credenciales del enunciado están en minúscula. |
| B-09 | aplicado (solo documentación) | `25e9825` | Aclaración en el README: los conteos del resumen describen lo que el CSV aporta, no las inserciones de esa ejecución. |
| B-10 | aplicado (mínimo) | `0aa4244` | Solo se desactiva `X-Powered-By`; `helmet` queda como mejora futura. |
| B-11 | no aplicado | — | Mejora futura: Dockerfile multi-stage, `USER node` y seed solo en el primer arranque. El perfil `app` es opcional y funciona; con B-01 la recarga en cada arranque ya no duplica. |
| B-12 | aplicado | `38d27a7` | `lint` solo verifica; `lint:fix` corrige. |
| B-13 | aplicado | `b9e1c65` | `api/README.md` remite al README raíz. |
| B-14 | aplicado | `74ae27a` | El id de `GET /products/:id/delete` se valida (400 si no es válido) antes de repetirlo en el 405. |
| B-15 | no aplicado | — | Mejora futura: `PATCH {}` no debería tocar la auditoría. |
| B-16 | no aplicado | — | Mejora futura: `BCRYPT_ROUNDS` en un único módulo (hoy hay dos constantes iguales). |
| B-17 | no aplicado | — | Mejora futura: `@MaxLength(72)` en la contraseña (límite de bcrypt). |
| B-18 | no aplicado | — | Mejora futura: `strict: true` en el tsconfig de la API; con poco margen para el riesgo a última hora. |
| B-19 | no aplicado | — | Mejora futura y posible cambio en vivo: `GET /products?subCategoryCode=`. El criterio HU-01 #1 se refiere al modelo. |
| B-20 | no aplicado | — | Mejora futura: hash del CSV o vaciar `raw_productos` antes de reinsertar si el archivo cambiara. El CSV oficial es fijo. |

**Hallazgos adicionales durante la aplicación:**
- `nest build` emite aunque haya errores de tipos (en B-04 un `string | string[]` de Express 5 pasó el build). Desde entonces cada paso se verificó también con `tsc --noEmit`.
- El límite de B-03 cuenta todos los logins de la IP en el último minuto; la guía del README lo explica en el paso 19.
