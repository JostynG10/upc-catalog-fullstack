# Análisis inicial de la prueba técnica — Catálogo de Productos UPC

> Documento generado en una sesión de análisis previa con Claude (Opus 5.5, claude.ai) el 2026-12-01.
> Es la **fuente de verdad de las decisiones**. Cualquier IA o persona que continúe el trabajo debe leerlo completo antes de escribir código.

## 1. Contexto y restricciones duras

- **Entrega:** 1 de diciembre de 2026, **10:00 p. m. hora El Salvador (UTC-6) = 11:00 p. m. hora Colombia (UTC-5)**. Los commits posteriores no cuentan. El correo dice "1 de noviembre" por error: el PDF es del 26 de noviembre.
- **Stack no negociable:** NestJS (API, puerto 3000), Next.js (front, puerto 3001), PostgreSQL usando el `docker-compose.yml` entregado. Usaremos TypeScript.
- **Repo público** sin invitación. Debe incluir `.env` (lo exige el PDF; son credenciales locales de prueba).
- **Commits incrementales** con Conventional Commits. Nunca un solo commit grande.
- **Carpeta `ia/` obligatoria:** `README.md`, `prompts/` y `planes/`. Debe registrar las herramientas usadas, los prompts, los planes, y qué se aceptó, modificó o descartó de la IA y por qué.
- **README del proyecto:** cómo levantar la BD, la API y el front; cómo ejecutar la carga; variables de entorno; credenciales y un ejemplo de login; sección **Supuestos y decisiones**.
- **Defensa técnica posterior** (30–45 min) con un cambio en vivo. Todo debe ser explicable.

### Rúbrica

| Criterio | Peso |
|---|---|
| Funcionalidad obligatoria (carga, CRUD, login JWT, front) | 30% |
| Historial de commits | 15% |
| Uso de IA documentado (`ia/`) | 15% |
| Calidad de código y arquitectura (NestJS y Next.js) | 15% |
| Validaciones y manejo de errores | 10% |
| README y facilidad de arranque | 5% |
| Extras HU-E1..E3 | 10% |

**Prioridad:** HU-01 → HU-03 → HU-02 → HU-04. Después HU-E2 (/health), HU-E3 (select dependiente) y HU-E1 (tests con Jest).

## 2. Hallazgo principal

El correo avisa que las historias "las redactó un PO no técnico" y el PDF dice que se evalúa el **criterio**. Varias historias piden prácticas inseguras o incorrectas a propósito. **Decisión general:** cumplir la intención de negocio de cada historia, corregir lo inseguro y documentar cada desviación en el README ("Supuestos y decisiones") y en `ia/`.

## 3. Decisiones sobre las historias de usuario

| # | Lo que pide el PO | Problema | Decisión |
|---|---|---|---|
| D1 | Guardar UpcCode como campo numérico | Pierde los ceros a la izquierda: `010433218194` (Id 102) y `10433218194` (Id 103) colisionarían | `char(12)` + `CHECK (upc_code ~ '^[0-9]{12}$')` + índice `UNIQUE`. La búsqueda por índice es igual de rápida. |
| D2 | Contraseñas legibles desde la BD para soporte | Grave fallo de seguridad | Hash con **bcrypt**. Soporte **resetea** la clave en lugar de leerla (script `npm run user:reset-password` si da el tiempo). |
| D3 | El front envía `X-Jwt-Secret` y la API firma y valida con ese secreto | Cualquiera puede firmar un token con rol admin | El secreto vive **solo en la API** (`JWT_SECRET` del `.env`). El header `X-Jwt-Secret` se **acepta y se ignora**, así el front del evaluador no falla. El front no lo envía. |
| D4 | El token no expira | Un token robado sirve para siempre | Expira según `JWT_EXPIRES_IN` (8h). Al recibir un 401, el front vuelve al login. |
| D5 | `GET /auth/login?username=&password=` | La contraseña queda en logs, historial y proxies | **Opción B (elegida):** endpoint principal `POST /auth/login` con body JSON. Se mantiene `GET /auth/login` por compatibilidad, marcado como `@deprecated` en el código, en el README y con el header `Deprecation: true`. El front usa el POST. <br>**Actualizado:** se cambió a la opción A, ver decisiones.md |
| D6 | El 401 dice si el usuario no existe o si la contraseña está mal | Permite descubrir qué usuarios existen | Mensaje único: "Usuario o contraseña inválidos". |
| D7 | Token en el body en POST/PUT/DELETE | No es estándar, el token queda en los logs del body y la lógica de guards queda duplicada | `Authorization: Bearer` en **todas** las peticiones. Si llega un campo `token` en el body, se ignora (con whitelist se descarta). |
| D8 | Eliminar con `GET /products/:id/delete` | Un GET no debe tener efectos: prefetch, crawlers o CSRF podrían borrar | `DELETE /products/:id`. El GET no se implementa (o responde 405 explicando la alternativa). |
| D9 | Los errores devuelven el mensaje técnico completo | Expone el stack, el SQL y el esquema | Un filtro global de excepciones devuelve `{ statusCode, message, errorId, timestamp, path }` y registra el detalle con el mismo `errorId`. Soporte busca por `errorId`. |
| D10 | El front descarga todo el listado para validar si el UPC está duplicado | No escala y tiene condición de carrera | La garantía es la restricción `UNIQUE` en la BD, que la API traduce a **409**. En el front se puede hacer una validación rápida contra el listado ya cargado como ayuda de UX, pero no es la garantía. |
| D11 | El front envía DateAdded/AddedBy/UpdatedDate/ModifiedBy | El cliente puede falsificar la auditoría | Los fija el **servidor**: el usuario sale del JWT y la fecha, del reloj UTC. El formulario los muestra como solo lectura. |
| D12 | CORS desde cualquier origen | Innecesario | `CORS_ORIGIN` en el `.env` (`http://localhost:3001`). |
| D13 | Token en localStorage | Riesgo ante XSS | **Se acepta** por el alcance de la prueba (lo pide el PO y React escapa el contenido). Se documenta que en producción iría en una cookie httpOnly. |
| D14 | `/load` sin token | Riesgo leve | La carga principal es por **CLI**: `npm run seed`. Si se expone `POST /load`, solo con `ENABLE_LOAD_ENDPOINT=true`. |

## 4. Modelo de datos (propuesta)

- `categories(code PK varchar, name)`
- `subcategories(code PK varchar, category_code FK → categories, name)`
- `products(id serial PK, upc_code char(12) UNIQUE CHECK, upc_description text NULL, subcategory_code FK → subcategories, date_added timestamptz, updated_date timestamptz, added_by, modified_by, source_id int NULL)`
  - La categoría de un producto se deriva de su subcategoría (no se duplica). La API valida que `categoryCode` coincida con la categoría de la subcategoría y responde 400 si no.
  - `source_id` = Id del CSV. **No** es la PK porque el CSV tiene Ids repetidos.
- `users(id, username UNIQUE, password_hash, role enum('admin','manager'))`
- `raw_productos`: copia **literal** de las 120 filas del CSV (todas texto) + `line_number` + `load_status` (`loaded`/`rejected`/`duplicate`) + `reject_reason`. Esto cumple "no perder ningún registro" sin meter datos inválidos al catálogo.
- Migraciones reproducibles del ORM.

## 5. Datos del CSV (120 filas) — política de carga

Se parsea con una librería CSV real (`csv-parse`) para respetar las comillas. Se normaliza con `trim` y con mayúsculas en los códigos de categoría y subcategoría. Las fechas deben estar en ISO 8601 UTC estricto y ser válidas. La carga es idempotente: upsert de categorías y subcategorías, productos por `upc_code` y `raw_productos` por `line_number`.

| Fila (Id) | Problema | Decisión |
|---|---|---|
| Id 2 (dos veces, idénticas) | Duplicado exacto | Se carga una vez; la otra queda como `duplicate` |
| Id 50 (dos veces, productos distintos) | Id de origen repetido | Se cargan **ambos** (UPC distintos); el Id del CSV no es la PK |
| Id 101 | UPC `731135748917` ya usado por el Id 9 (otro producto) | Rechazado: "UPC duplicado". No se sobrescribe un producto con otro distinto |
| Id 102 | UPC con cero a la izquierda | **Válido** (por eso no se usa un tipo numérico) |
| Id 103 | UPC de 11 dígitos | Rechazado (rellenarlo chocaría con el 102) |
| Id 104 | `4.24E+11` (notación científica de Excel) | Rechazado: se perdió la precisión |
| Id 105 | `32871O122691` (letra O) | Rechazado; no se corrige automáticamente |
| Id 107 | UPC con espacios | Válido después del `trim` |
| Id 108 | Códigos en minúscula (`lac`, `lac-yog`) | Válido después de pasarlos a mayúsculas |
| Id 109, 110 | Comas y comillas escapadas en la descripción | Válidos con un parser CSV real |
| Id 111 | Descripción vacía | **Válido**: la descripción no es obligatoria según las reglas |
| Id 112 | Categoría BEB con subcategoría LAC-LEC | Rechazado: la subcategoría no pertenece a la categoría |
| Id 113 | Categoría vacía | Rechazado: campo obligatorio (no se infiere) |
| Id 114 | Subcategoría vacía | Rechazado: campo obligatorio |
| Id 115 | Fecha 2026-02-30 | Rechazado: fecha inválida |
| Id 116 | Fecha `15/03/2026 10:00` | Rechazado: no está en ISO 8601 |
| Id 117 | UpdatedDate anterior a DateAdded | Rechazado: auditoría incoherente |
| Id 118 | Coma sin comillas, 10 columnas | Rechazado: número de columnas inválido |

**Resultado esperado** (sirve para tests y para el README):
- `raw_productos`: 120
- Productos cargados: **108**
- Rechazados: **11**
- Duplicados exactos: **1**
- Categorías: **5** (BEB, LAC, LIM, PAN, SNK)
- Subcategorías: **17**

Si se ejecuta la carga una segunda vez, los conteos no cambian. El comando imprime un resumen con esta forma (criterio HU-01 #4):

```
Carga finalizada: categorías=5, subcategorías=17, productos=108, rechazados=11, duplicados=1, filas_origen=120
```

## 6. Endpoints finales

| Método | Ruta | Auth | Rol |
|---|---|---|---|
| POST | /auth/login (body `{username,password}`) | No | — |
| GET | /auth/login?username=&password= (**deprecated**, compatibilidad) | No | — <br>**Actualizado:** responde 405 (opción A), ver decisiones.md |
| GET | /products | Bearer | admin, manager |
| GET | /products/:id | Bearer | admin, manager |
| POST | /products | Bearer | admin |
| PUT/PATCH | /products/:id | Bearer | admin |
| DELETE | /products/:id | Bearer | admin |
| GET | /categories | Bearer | admin, manager |
| GET | /categories/:code/subcategories | Bearer | admin, manager |
| GET | /health | No | — (HU-E2) |
| POST | /load | No (solo con flag) | — (opcional) |

Códigos de respuesta:
- 400: validación (indica qué campo falla)
- 401: sin token o token inválido
- 403: un manager intenta escribir
- 404: el producto no existe
- 409: UPC duplicado
- 500: error genérico con `errorId`

Fechas siempre `YYYY-MM-DDTHH:mm:ssZ` (sin milisegundos).

## 7. Usuarios semilla

| Usuario | Contraseña | Rol |
|---|---|---|
| admin@prueba.local | Admin123! | admin |
| manager@prueba.local | Manager123! | manager |

## 8. Cronograma sugerido (hora Colombia)

| Hora | Fase |
|---|---|
| 12:00–12:30 | F0 Setup: monorepo, `ia/`, docs de handoff, Postgres arriba, primer push |
| 12:30–14:30 | F1 HU-01: modelo, migraciones, seed idempotente con resumen |
| 14:30–15:45 | F2 HU-03: auth (login POST+GET, JWT, guards, roles) |
| 15:45–17:15 | F3 HU-02/04 API: CRUD, validaciones, filtro de errores, categorías |
| 17:15–20:15 | F4 Front: login/logout, listado, detalle, formulario con select dependiente, eliminar con confirmación, UI por rol |
| 20:15–21:00 | F5 Extras: /health + healthcheck, tests Jest |
| 21:00–22:15 | F6 README, `ia/`, prueba en limpio (`docker compose down -v` y levantar desde cero) |
| **22:30** | **Congelar código. Push final antes de las 22:45 y enviar el correo.** |
