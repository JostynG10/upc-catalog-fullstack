# Catálogo de Productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC:
**carga** del CSV oficial a PostgreSQL, **API REST** en NestJS con JWT y roles (`admin` / `manager`) y **front** en Next.js.

Enunciado: [`PruebaTecnica_Productos_UPC.pdf`](PruebaTecnica_Productos_UPC.pdf) · Uso de IA: [`ia/`](ia/README.md)

> **¿Va a evaluar la API?** Lea primero la [sección 2: Cómo probar la API (diferencias con el PDF)](#2-cómo-probar-la-api-diferencias-con-el-pdf). Por seguridad, algunos endpoints difieren del enunciado.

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
# Login: credenciales en el body JSON
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'
# → {"accessToken":"eyJhbGciOiJIUzI1NiIs..."}

# Usar el token (siempre en el header Authorization, también en POST/PUT/DELETE)
curl http://localhost:3000/products -H "Authorization: Bearer <accessToken>"
```

`POST /auth/login` es la **única** forma de iniciar sesión: el `GET /auth/login?username=&password=` del enunciado responde 405 (ver sección 2).

---

## 2. Cómo probar la API (diferencias con el PDF)

> **Para el evaluador:** la API sigue estándares de seguridad (OWASP, RFC 6750 para tokens Bearer, semántica HTTP) y por eso **difiere del enunciado en algunos puntos**. Las historias las redactó un PO no técnico: se entrega lo que el negocio necesita, sin mantener compatibilidad con los puntos inseguros. **Pruebe con esta guía, no con los ejemplos del PDF.** Cada diferencia está justificada en la sección 9 y en [`ia/decisiones.md`](ia/decisiones.md).

| El PDF indica | Cómo se hace en esta API | Por qué |
|---|---|---|
| Login con `GET /auth/login?username=&password=` | **Solo `POST /auth/login`** con body JSON `{ "username", "password" }`. El `GET` responde **405** con `Allow: POST` | Las credenciales en la URL quedan en logs, historial y proxies (D5) |
| Enviar `X-Jwt-Secret` en cada petición | **No hace falta**: si se envía, se ignora. El secreto vive solo en la API | Con el secreto en el front, cualquiera podría firmar un token de admin (D3) |
| Token en el body (campo `token`) en POST/PUT/DELETE | **Siempre `Authorization: Bearer <token>`**, también en POST, PUT, PATCH y DELETE. El campo `token` del body se descarta y **no autentica** (401 si solo viene ahí) | Estándar RFC 6750, una sola vía de autenticación y sin tokens en los logs de los bodies (D7) |
| Eliminar con `GET /products/:id/delete` | **`DELETE /products/:id`**. El `GET` responde **405** con `Allow: DELETE` | Un GET con efectos se dispara con prefetch, crawlers o CSRF (D8) |
| El front envía `DateAdded`, `AddedBy`, `UpdatedDate`, `ModifiedBy` | **Los asigna el servidor** (reloj UTC + usuario del token). Si se envían, se ignoran | El cliente podría falsificar la auditoría (D11) |
| El token no expira | **Expira** a las 8 h (`JWT_EXPIRES_IN`); después la API responde 401 | Un token robado no debe valer para siempre (D4) |
| La contraseña debe poder leerse desde la BD | **Hash bcrypt**: soporte la resetea, no la lee | Guardar contraseñas legibles es un fallo grave (D2) |
| Los errores devuelven el mensaje técnico completo | **Mensaje claro + `errorId`**; el detalle técnico va solo al log de la API con ese `errorId` | No exponer el stack, el SQL ni el esquema (D9) |
| (No lo menciona) Intentos de login ilimitados | **Máximo 10 intentos de login por minuto y por IP**; después, **429** con `Retry-After: 60` | Frena la fuerza bruta contra las contraseñas semilla, que son públicas (auditoría B-03) |

### Secuencia de prueba con curl

Con la BD, las migraciones, la carga y la API en marcha (sección 1). Los comandos son para **bash** (Linux, macOS o Git Bash en Windows) y no requieren `jq`. Las salidas son **reales**, obtenidas al ejecutar esta misma secuencia (resumidas). En cada ejecución cambian el `errorId`, el `timestamp` y **los ids de los productos creados**: el `122` de los pasos 6 a 11 es un ejemplo, y los comandos usan siempre el id real guardado en `$ID`.

```bash
API=http://localhost:3000
J="Content-Type: application/json"

# 1. Login como admin → guarda el token
TOKEN=$(curl -s -X POST $API/auth/login -H "$J" \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}' \
  | sed -E 's/.*"accessToken":"([^"]+)".*/\1/')
echo "${TOKEN:0:20}…"
# → eyJhbGciOiJIUzI1NiIs…

# 2. Listar (108 productos tras la carga)
curl -s $API/products -H "Authorization: Bearer $TOKEN"
# → [{"id":1,"upcCode":"795106933306","upcDescription":"Bebida Energizante Sin Azúcar 473ml Pack 6",
#     "categoryCode":"BEB","subCategoryCode":"BEB-ENE","dateAdded":"2025-11-26T17:03:38Z", …}, …]

# 3. Ver el detalle
curl -s $API/products/24 -H "Authorization: Bearer $TOKEN"
# → {"id":24,"upcCode":"769890063778","upcDescription":"Bebida Hidratante Limón 600ml","categoryCode":"BEB",
#    "subCategoryCode":"BEB-ENE","dateAdded":"2025-12-20T12:37:22Z","updatedDate":"2026-01-10T17:19:22Z",
#    "addedBy":"acastro","modifiedBy":"kmartinez","sourceId":23}

# 4. Crear sin los campos obligatorios → 400 (indica cada campo)
curl -s -X POST $API/products -H "Authorization: Bearer $TOKEN" -H "$J" \
  -d '{"upcDescription":"Sin códigos"}'
# → {"statusCode":400,"error":"Bad Request","message":["upcCode es obligatorio","categoryCode es obligatorio",
#    "subCategoryCode es obligatorio"],"errors":{"upcCode":"upcCode es obligatorio", …},"errorId":"…","path":"/products"}

# 5. Crear con una subcategoría de otra categoría → 400
curl -s -X POST $API/products -H "Authorization: Bearer $TOKEN" -H "$J" \
  -d '{"upcCode":"999999999990","categoryCode":"BEB","subCategoryCode":"LAC-LEC"}'
# → {"statusCode":400,"error":"Bad Request","message":["La subcategoría LAC-LEC no pertenece a la categoría BEB"],
#    "errors":{"subCategoryCode":"La subcategoría LAC-LEC no pertenece a la categoría BEB"},"errorId":"…"}

# 6. Crear (válido) → 201; la auditoría la asigna el servidor. Guarda el id
ID=$(curl -s -X POST $API/products -H "Authorization: Bearer $TOKEN" -H "$J" \
  -d '{"upcCode":"999999999990","upcDescription":"Producto de prueba","categoryCode":"LAC","subCategoryCode":"LAC-LEC"}' \
  | tee /dev/stderr | sed -E 's/.*"id":([0-9]+).*/\1/')
# → {"id":122,"upcCode":"999999999990","upcDescription":"Producto de prueba","categoryCode":"LAC",
#    "subCategoryCode":"LAC-LEC","dateAdded":"2026-12-01T22:53:05Z","updatedDate":"2026-12-01T22:53:05Z",
#    "addedBy":"admin@prueba.local","modifiedBy":"admin@prueba.local","sourceId":null}

# 7. Crear con un UPC que ya existe → 409
curl -s -X POST $API/products -H "Authorization: Bearer $TOKEN" -H "$J" \
  -d '{"upcCode":"999999999990","categoryCode":"LAC","subCategoryCode":"LAC-LEC"}'
# → {"statusCode":409,"error":"Conflict","message":"El UpcCode 999999999990 ya existe en el catálogo",
#    "errors":{"upcCode":"El UpcCode 999999999990 ya existe en el catálogo"},"errorId":"…"}

# 8. Editar con PUT (reemplazo completo: todos los obligatorios)
curl -s -X PUT $API/products/$ID -H "Authorization: Bearer $TOKEN" -H "$J" \
  -d '{"upcCode":"999999999990","upcDescription":"Editado con PUT","categoryCode":"LAC","subCategoryCode":"LAC-QUE"}'
# → {"id":122,…,"upcDescription":"Editado con PUT","subCategoryCode":"LAC-QUE",…,"modifiedBy":"admin@prueba.local"}

# 9. Editar con PATCH (parcial)
curl -s -X PATCH $API/products/$ID -H "Authorization: Bearer $TOKEN" -H "$J" \
  -d '{"upcDescription":"Editado con PATCH"}'
# → {"id":122,…,"upcDescription":"Editado con PATCH","subCategoryCode":"LAC-QUE",…}

# 10. Eliminar con DELETE → 204
curl -s -o /dev/null -w "%{http_code}\n" -X DELETE $API/products/$ID -H "Authorization: Bearer $TOKEN"
# → 204

# 11. Id inexistente → 404
curl -s $API/products/$ID -H "Authorization: Bearer $TOKEN"
# → {"statusCode":404,"error":"Not Found","message":"El producto con id 122 no existe","errorId":"…"}

# 12. Manager: consulta sí; crear, editar o eliminar → 403
MANAGER=$(curl -s -X POST $API/auth/login -H "$J" \
  -d '{"username":"manager@prueba.local","password":"Manager123!"}' \
  | sed -E 's/.*"accessToken":"([^"]+)".*/\1/')
curl -s -o /dev/null -w "GET    %{http_code}\n" $API/products -H "Authorization: Bearer $MANAGER"
curl -s -o /dev/null -w "POST   %{http_code}\n" -X POST $API/products -H "Authorization: Bearer $MANAGER" -H "$J" \
  -d '{"upcCode":"999999999991","categoryCode":"LAC","subCategoryCode":"LAC-LEC"}'
curl -s -o /dev/null -w "PUT    %{http_code}\n" -X PUT $API/products/24 -H "Authorization: Bearer $MANAGER" -H "$J" \
  -d '{"upcCode":"769890063778","categoryCode":"BEB","subCategoryCode":"BEB-ENE"}'
curl -s -o /dev/null -w "DELETE %{http_code}\n" -X DELETE $API/products/24 -H "Authorization: Bearer $MANAGER"
# → GET    200
#   POST   403
#   PUT    403
#   DELETE 403      (cuerpo: {"statusCode":403,"error":"Forbidden","message":"No tienes permisos para realizar esta acción",…})

# 13. Sin token → 401
curl -s $API/products
# → {"statusCode":401,"error":"Unauthorized","message":"Token de autenticación requerido (header Authorization: Bearer <token>)",…}

# 14. Token solo en el body (como pedía el PDF) → 401: no autentica
curl -s -X POST $API/products -H "$J" \
  -d "{\"token\":\"$TOKEN\",\"upcCode\":\"999999999992\",\"categoryCode\":\"LAC\",\"subCategoryCode\":\"LAC-LEC\"}"
# → {"statusCode":401,"error":"Unauthorized","message":"Token de autenticación requerido (header Authorization: Bearer <token>)",…}

# 15. Login por GET (como pedía el PDF) → 405, no devuelve token
curl -s -i "$API/auth/login?username=admin@prueba.local&password=Admin123!"
# → HTTP/1.1 405 Method Not Allowed
#   Allow: POST
#   {"statusCode":405,"error":"Method Not Allowed",
#    "message":"Enviar credenciales en la URL no está permitido. Use POST /auth/login con body JSON","path":"/auth/login",…}

# 16. Eliminar por GET (como pedía el PDF) → 405
curl -s -i $API/products/24/delete -H "Authorization: Bearer $TOKEN"
# → HTTP/1.1 405 Method Not Allowed
#   Allow: DELETE
#   {"statusCode":405,"error":"Method Not Allowed","message":"Eliminar con GET no está permitido. Use DELETE /products/24",…}

# 17. Salud de la API y de la BD (público)
curl -s $API/health
# → {"status":"ok","api":"up","database":"up","timestamp":"2026-12-01T22:53:05Z"}

# 18. Cuerpo de más de 100 KB → 413 (error del cliente, no un 500)
head -c 200000 /dev/zero | tr '\0' 'x' | sed 's/^/{"username":"/; s/$/","password":"x"}/' > /tmp/upc-big.json
curl -s -X POST $API/auth/login -H "$J" --data-binary @/tmp/upc-big.json
# → {"statusCode":413,"error":"Payload Too Large","message":"El cuerpo de la petición es demasiado grande",…}

# 19. Límite de intentos de login: 10 por minuto y por IP → 429 (ejecútelo al final:
#     bloquea los logins de su IP durante 60 s)
for i in $(seq 1 11); do
  curl -s -o /dev/null -w "%{http_code} " -X POST $API/auth/login -H "$J" \
    -d '{"username":"admin@prueba.local","password":"incorrecta"}'
done; echo
# → 401 401 401 401 401 401 401 401 429 429 429
#   (el límite cuenta TODOS los logins de la IP en el último minuto: aquí incluye los de los pasos 1 y 12)
curl -s -i -X POST $API/auth/login -H "$J" -d '{"username":"admin@prueba.local","password":"Admin123!"}'
# → HTTP/1.1 429 Too Many Requests
#   Retry-After: 60
#   {"statusCode":429,"error":"Too Many Requests",
#    "message":"Demasiados intentos de inicio de sesión. Espere un minuto e intente de nuevo",…}
```

> En el paso 15 la respuesta no repite la query string (`"path":"/auth/login"`): la API nunca devuelve ni registra en sus logs valores enviados en la URL.
>
> **Límite de login:** sin el paso 19, la guía y la colección de Postman hacen 2 logins cada una y quedan por debajo del límite. El paso 19 (y la petición 19 de la colección) agota el límite **a propósito**: después, los logins desde su IP responden 429 durante 60 s. Si recibe un 429 inesperado, espere un minuto.

### Colección de Postman

[`docs/postman_collection.json`](docs/postman_collection.json) contiene las mismas peticiones, en el mismo orden (pasos 1 a 19). Impórtela en Postman (*Import → File*), ejecute primero **"1. Login admin"** (un script guarda el token en `{{token}}`) y después las demás en orden. La **19 (429) va al final porque bloquea el login durante 60 s**; la 18 genera su cuerpo de ~200 KB con un pre-request script. Las variables de la colección son `baseUrl` (por defecto `http://localhost:3000`), `token`, `managerToken` y `productId`, y se rellenan solas.

---

## 3. Carga inicial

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
- **Idempotente:** se puede ejecutar varias veces sin duplicar nada. Cada línea del CSV crea su producto **solo la primera vez**: una recarga no sobrescribe los cambios hechos desde la aplicación (ni siquiera un UPC editado) ni vuelve a crear los productos eliminados.
- **Qué significan los conteos del resumen (también en una recarga):** describen lo que el CSV aporta al catálogo, no las inserciones de esa ejecución. `productos=108` son las filas válidas del archivo; `rechazados` y `duplicados` son las filas que no pasan al catálogo, y `filas_origen` es el total de líneas. En una recarga el resumen es idéntico aunque no se inserte nada nuevo (ni se recreen los productos editados o eliminados desde la aplicación).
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

## 4. Variables de entorno (`.env` en la raíz)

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

## 5. API

Todas las rutas, salvo login, `/health` y `/load`, requieren `Authorization: Bearer <token>`.

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| POST | `/auth/login` | público | **Única** forma de login: body `{ username, password }` → `{ accessToken }`. Máximo 10 intentos por minuto y por IP (429) |
| GET | `/auth/login` | — | **405** (`Allow: POST`): credenciales en la URL no permitidas; usar `POST /auth/login` |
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

**Códigos de respuesta:** 400 validación (indica el campo) · 401 sin token o token inválido/expirado · 403 el rol no tiene permiso · 404 no existe · 405 método no permitido · 409 UPC duplicado · 413 cuerpo de la petición demasiado grande (más de 100 KB) · 429 demasiados intentos de login (10 por minuto y por IP, con `Retry-After`) · 500 error inesperado.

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

## 6. Front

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
- **Listado:** el header de la app, la búsqueda y el encabezado de la tabla quedan fijos; solo se desplazan las filas (con scroll horizontal en pantallas angostas).
- **Sesión:** un token caducado o mal formado se borra y el login avisa "Tu sesión expiró". Si al eliminar el producto ya no existía, la fila se quita igual.
- **Accesibilidad:** el diálogo usa `<dialog>` nativo (foco atrapado y devuelto al cerrar); los errores de cada campo se enlazan con `aria-describedby` y, al enviar con errores, el foco va al primer campo inválido.
- **Cabeceras de seguridad** (`next.config.ts`): `Content-Security-Policy` (`frame-ancestors 'none'`, `connect-src` limitado al front y a la API, `object-src 'none'`, `base-uri 'self'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` y sin `X-Powered-By`.

---

## 7. Pruebas

```bash
cd api
npm test            # 73 pruebas unitarias (Jest), sin necesidad de BD
npm run test:e2e    # 13 pruebas e2e (supertest) contra la BD real: requiere BD, migraciones y seed
npm run typecheck   # comprobación de tipos (tsc --noEmit)

cd ../web
npm run typecheck   # next typegen && tsc --noEmit: genera los tipos de las rutas de Next y comprueba;
                    # funciona en un clon recién creado, sin hacer build antes
npm run lint        # en api/ y web/: solo verifica (en api/, lint:fix corrige)
```

Cubren las reglas de la carga contra el CSV real, los campos obligatorios, el UPC único (409), la subcategoría de otra categoría (400), la auditoría del servidor, el login (mensaje único, HS256, expiración, otro secreto, `GET /auth/login` → 405), el token solo en el body (401), el filtro de errores (sin query string ni detalle técnico; 413 en lugar de 500), el `JwtAuthGuard` (expirado, otro secreto, `alg: none`, Bearer mal formado, `@Public`), los ids ambiguos (`1e2`, `0x10` → 400), la recarga que no duplica un UPC editado, el límite de login (429) y los permisos por rol (403 del manager).

---

## 8. Docker (opcional)

```bash
docker compose --profile app up -d --build   # API en un contenedor (migraciones y carga incluidas)
docker compose --profile tools up -d         # Adminer en http://localhost:8080 (servidor "db")
docker compose down -v                       # reinicia desde cero (borra los datos)
```

El servicio `api` usa **`GET /health` como healthcheck** (HU-E2) y espera a que la BD esté healthy. Detén la API local antes de levantarlo (usan el mismo puerto 3000).

---

## 9. Supuestos y decisiones

Las historias de usuario las redactó un PO no técnico y varias piden prácticas inseguras. **Criterio:** cumplir la necesidad de negocio de cada historia, corregir lo inseguro y documentar cada desviación. El detalle está en [`ia/decisiones.md`](ia/decisiones.md).

| # | El enunciado pide | Se implementó | Por qué |
|---|---|---|---|
| D1 | UpcCode como campo numérico | `char(12)` + `CHECK ^[0-9]{12}$` + `UNIQUE` | Un número pierde los ceros a la izquierda (`010433218194` ≠ `10433218194`); el índice único es igual de rápido |
| D2 | Contraseñas legibles desde la BD | Hash **bcrypt** | Guardar contraseñas en claro es un fallo grave; soporte las resetea, no las lee |
| D3 | El front envía `X-Jwt-Secret` y la API firma con él | El secreto vive **solo en la API**; el header se acepta y se ignora | Con el secreto en el front, cualquiera podría firmar un token de admin |
| D4 | El token no expira | Expira según `JWT_EXPIRES_IN` (8 h); con un 401 el front vuelve al login | Un token robado no debe valer para siempre |
| D5 | Login por `GET` con la contraseña en la URL | **Solo `POST /auth/login`** con body; el `GET` responde **405** (`Allow: POST`) y no autentica | Las credenciales en la URL quedan en logs, historial y proxies. Se prioriza la seguridad sobre la compatibilidad con un contrato erróneo |
| D6 | El 401 dice si el usuario no existe o si la contraseña está mal | Mensaje único "Usuario o contraseña inválidos" (y tiempo de respuesta igual) | Evita descubrir qué usuarios existen |
| D7 | Token en el body en POST/PUT/DELETE | `Authorization: Bearer` siempre; el campo `token` del body se descarta y **no autentica** (401 si solo viene ahí) | Estándar RFC 6750, una sola vía de autenticación y sin tokens en los logs de los bodies |
| D8 | Eliminar con `GET /products/:id/delete` | `DELETE /products/:id`; el GET responde 405 | Un GET con efectos se dispara con prefetch, crawlers o CSRF |
| D9 | Errores con el mensaje técnico completo | Mensaje claro + `errorId`; el detalle va solo al log | No exponer el stack, el SQL ni el esquema |
| D10 | El front descarga todo el listado para validar el UPC | `UNIQUE` en la BD → 409; el chequeo en el front es solo ayuda de UX | Condición de carrera; la garantía tiene que estar en la BD |
| D11 | El front envía la auditoría (fechas y usuarios) | La fija el servidor (reloj UTC + usuario del JWT); si se envía, se ignora | El cliente podría falsificarla |
| D12 | CORS desde cualquier origen | `CORS_ORIGIN` del `.env` | Mínimo privilegio |
| D13 | Token en localStorage | **Se mantiene** en localStorage, con mitigaciones: React sin HTML crudo, CSP (`connect-src` solo hacia el front y la API; `frame-ancestors 'none'`), expiración de 8 h y borrado del token caducado | Es un criterio explícito (HU-03 #4) y su riesgo depende de un XSS, que está mitigado. Se evaluó un modelo híbrido (cookie httpOnly + `SameSite=Strict`, con Bearer para Postman y tests) y se descartó para esta entrega: contradice el criterio, toca el núcleo de la autenticación a horas del cierre, una cookie httpOnly no evita que un XSS actúe en nombre del usuario y, con dominios distintos, exigiría `SameSite=None` y CSRF (I34) |
| D14 | `/load` sin token | Carga por CLI (`npm run seed`); `POST /load` solo con flag | No dejar abierto por defecto un endpoint que escribe datos |

**Otros supuestos:**
- "Cargar todas las filas tal como vienen" se interpreta como **no perder ninguna** (`raw_productos`) sin meter datos inválidos al catálogo.
- La relación subcategoría → categoría es la que declara la mayoría de las filas del CSV.
- El CSV solo trae códigos: los nombres de categorías y subcategorías quedan vacíos; no se inventan.
- Fechas siempre en `YYYY-MM-DDTHH:mm:ssZ` (UTC, sin milisegundos), al recibir y al devolver.
- PUT exige todos los campos y PATCH es parcial; ambos validan que la subcategoría pertenezca a la categoría.
- Versiones fijadas a propósito (NestJS 11, Prisma 6, `@nestjs/config` 4): las más recientes cambiaban a ESM y Vitest o exigían driver adapters. Ver [`ia/decisiones.md`](ia/decisiones.md) (I2, I3, I7).
- **Límite de intentos de login:** 10 por minuto y por IP (429). Solo en `POST /auth/login`; el resto de la API no tiene límite. El contador está en memoria (con varias instancias haría falta un almacén compartido, p. ej. Redis).
- **Cabeceras de seguridad en el front:** CSP sin restringir `script-src` (exigiría nonces con `proxy.ts`; sería el siguiente paso). `connect-src` también bloquea, solo en `next dev`, extensiones del editor que envían datos a otros puertos de localhost (p. ej. Console Ninja); no afecta a la app ni a la recarga en caliente.
- **Auditorías:** el backend y el front se auditaron antes de la entrega ([`ia/auditorias/`](ia/auditorias/)); lo que se aplicó y lo que quedó como mejora futura está en la sección "Resolución" de cada reporte.
- Las credenciales del seed y el `.env` son de prueba y se versionan a propósito (las alertas de escáneres de secretos como GitGuardian son falsos positivos, ver I23); en producción irían en un gestor de secretos.

---

## 10. Limitaciones conocidas y qué se haría en producción

Es una prueba técnica con un plazo de un día: estas decisiones son conscientes y están documentadas. El resto de mejoras futuras, con su motivo, está en la sección "Resolución" de las auditorías ([backend](ia/auditorias/backend.md#resolución) y [front](ia/auditorias/frontend.md#resolución)).

| Tema | Hoy | En producción | Referencia |
|---|---|---|---|
| Sesión | JWT en localStorage (criterio HU-03 #4), mitigado con CSP, expiración de 8 h y borrado del token caducado | Cookie httpOnly + `SameSite`; si el front y la API están en dominios distintos, `SameSite=None; Secure` y protección CSRF | D13, I34 |
| Revocación de tokens | El token vale hasta que expira (8 h), aunque se borre el usuario o cambie su rol | Tokens de acceso cortos (5–15 min) + refresh token revocable, o `token_version` por usuario | B-06 |
| Límite de login | 10 intentos por minuto y por IP, contador en memoria de cada instancia | Almacén compartido (Redis) o WAF cuando haya varias réplicas | B-03 |
| Cabeceras de la API | Solo se desactiva `X-Powered-By` | `helmet` | B-10 |
| CSP del front | Sin `script-src` | `script-src` con nonces (`proxy.ts`) | F-01 |
| Secretos | `.env` versionado por requisito del enunciado; las credenciales semilla son públicas (están en el PDF) | Gestor de secretos con rotación; cambiar las contraseñas semilla y el `JWT_SECRET` | I23, I28 |
| Docker | Imagen de una etapa, ejecutada como root (perfil `app` opcional) | Multi-stage con `npm ci --omit=dev` y `USER node` | B-11 |
| Pruebas | Los e2e usan la BD de desarrollo del `.env` | BD de test aparte (p. ej. `DATABASE_URL` propia para `jest-e2e`) | B-07 |
| Cliente HTTP del front | Sin timeout: si la API acepta la conexión y no responde, el spinner espera | Timeout con `AbortSignal` y mensaje de reintento | F-06 |
| Usuarios | El nombre de usuario distingue mayúsculas | Normalizar a minúsculas (o `citext`) | B-08 |

---

## 11. Estructura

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
docs/                colección de Postman para evaluar la API
ia/                  uso de IA: planes, prompts, bitácora y decisiones
AGENTS.md            instrucciones para agentes de IA (CLAUDE.md → @AGENTS.md)
```
