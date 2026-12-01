# Registro de decisiones: qué propuso la IA y qué se hizo

Estados: **Aceptada** · **Modificada** (se aceptó con cambios) · **Descartada**.
Origen: `análisis` = sesión en claude.ai ([`planes/00-analisis-inicial.md`](planes/00-analisis-inicial.md)); `impl` = sesión de implementación con Claude Code.

| # | Origen | Lo que pedía el PO / el contexto | Propuesta de la IA | Estado | Por qué |
|---|---|---|---|---|---|
| D1 | análisis | UpcCode como campo numérico | `char(12)` + `CHECK ^[0-9]{12}$` + `UNIQUE` | Aceptada | Un tipo numérico pierde los ceros a la izquierda (el Id 102 `010433218194` chocaría con el 103). El índice da la misma velocidad. |
| D2 | análisis | Contraseña legible desde la BD | bcrypt; soporte resetea la clave en vez de leerla | Aceptada | Guardar contraseñas en claro es un fallo grave de seguridad. |
| D3 | análisis | El front envía `X-Jwt-Secret` y la API firma con él | El secreto solo en la API; el header se acepta y se ignora | Aceptada | Cualquiera podría firmar un token de admin. Se acepta el header para no romper a un cliente que lo envíe. |
| D4 | análisis | El token no expira | Expira según `JWT_EXPIRES_IN` (8h); con 401 el front vuelve al login | Aceptada | Un token robado no debe valer para siempre. |
| D5 | análisis | `GET /auth/login?username&password` | `POST /auth/login` principal; GET deprecated por compatibilidad | Aceptada (opción B) | Las credenciales en la URL quedan en logs y en el historial. Se mantiene el GET para cumplir el contrato del enunciado. |
| D6 | análisis | El 401 distingue "usuario no existe" de "contraseña mala" | Mensaje único | Aceptada | Evita que se puedan descubrir los usuarios existentes. |
| D7 | análisis | Token en el body en POST/PUT/DELETE | `Authorization: Bearer` siempre; el `token` del body se descarta | Aceptada | Es el estándar, no deja el token en los logs del body y no duplica la lógica de los guards. |
| D8 | análisis | Eliminar con `GET /products/:id/delete` | `DELETE /products/:id` | Aceptada | Un GET con efectos se dispara con prefetch, crawlers o CSRF. Ver T7. |
| D9 | análisis | Errores con el mensaje técnico completo | Filtro global con `errorId`; el detalle va solo al log | Aceptada | No exponer el stack, el SQL ni el esquema. Soporte busca el error por `errorId`. |
| D10 | análisis | El front descarga todo el listado para validar el UPC | `UNIQUE` en la BD → 409; el chequeo en el front es solo ayuda de UX | Aceptada | Hay condición de carrera y no escala. La garantía la da la BD. |
| D11 | análisis | El front envía la auditoría (fechas y usuarios) | La fija el servidor (usuario del JWT, reloj UTC) | Aceptada | El cliente podría falsificar la auditoría. |
| D12 | análisis | CORS desde cualquier origen | `CORS_ORIGIN` en el `.env` | Aceptada | Mínimo privilegio. |
| D13 | análisis | Token en localStorage | Se acepta y se documenta el riesgo | Aceptada | Alcance de la prueba. En producción iría en una cookie httpOnly. |
| D14 | análisis | `/load` sin token | Carga por CLI; `POST /load` solo con `ENABLE_LOAD_ENDPOINT=true` | Aceptada | No dejar un endpoint destructivo abierto por defecto. |
| I1 | impl | El prompt de arranque pedía `ia/plans/` | Usar `ia/planes/` (la carpeta ya existente) | Aceptada | Es lo que exige el PDF (sección 10) y ya contenía el análisis. |
| T6 | impl | D3 + D12 | Incluir `X-Jwt-Secret` en los `allowedHeaders` de CORS | Aceptada | Si no, el navegador bloquearía en el preflight a un cliente que envíe el header. |
| T7 | impl | D8 | `GET /products/:id/delete` responde 405 y explica la alternativa | Aceptada | Es más explícito que un 404 para quien siga el contrato original. |
| T2 | impl | Elegir el ORM | Prisma; fijar la versión 6 si la 7 complica la integración | Aceptada | Reduce el riesgo con un plazo de un solo día. |
| I2 | impl | Crear `api/` con Nest CLI | La CLI `latest` generó NestJS 12 (ESM puro, Vitest, telemetría `@nestjs/observe`). La IA propuso fijar **NestJS 11 + Jest** | Aceptada (la eligió el candidato) | HU-E1 pide Jest literalmente; CommonJS evita fricción con Prisma y class-validator en un plazo de un día; sin telemetría externa no solicitada. No se ejecutó `npx @nestjs/observe link` que sugería la CLI. |
| I3 | impl | T2: versión de Prisma | `latest` = 8.0.0-rc y la estable es 7.10 (exige driver adapters y un cliente ESM-first). Se fija **Prisma 6.19.3** (`prisma-client-js`, CommonJS) | Aceptada | Integración directa con NestJS 11 en CommonJS. Las 4 vulnerabilidades "high" de `npm audit` vienen de `@prisma/config` (`effect`, `deepmerge-ts`), que solo usa la CLI (devDependency) y no llega al runtime; corregirlas exige Prisma 7. |
| I4 | impl | Modelo de `raw_productos` | Además de las columnas de texto, guardar `raw_line` (la línea literal) y `product_id` (FK con SET NULL) | Aceptada | La fila 118 tiene 10 columnas y no cabe en 9 columnas: solo `raw_line` la conserva "tal como viene". `product_id` permite trazar fila → producto. |
| I5 | impl | Restricciones extra en la BD | `CHECK updated_date >= date_added` y códigos de categoría/subcategoría en mayúsculas | Aceptada | La integridad no depende solo de la API. Se verificó con INSERT de prueba (filas tipo 103 y 117, y código en minúsculas → rechazados). |
| I6 | impl | Nombre de la categoría | `categories.name` y `subcategories.name` admiten NULL | Aceptada | El CSV solo trae códigos; no se inventan datos del negocio. |
| I7 | impl | Validar el `.env` con `@nestjs/config` | `npm i` instaló `@nestjs/config` 12 (validación con Standard Schema, pensada para Nest 12). Se fija **4.0.4** (Nest 11) con Joi | Aceptada | Coherente con I2; API estable y documentada para Nest 11. |
| I8 | impl | Regla "la subcategoría pertenece a la categoría" en la carga (Id 112) | La relación subcategoría → categoría es la que declara la **mayoría** de las filas válidas del CSV (empate: la primera que aparece), no un prefijo en el código | Aceptada | Se basa en los datos y no en una convención supuesta. LAC-LEC aparece con LAC en muchas filas y con BEB solo en la 112, que queda rechazada. |
| I9 | impl | Recarga idempotente | Categorías, subcategorías y productos se crean **solo si no existen** (`upsert` con `update: {}`); `raw_productos` se actualiza por `line_number` | Aceptada | Volver a ejecutar la carga no duplica datos ni pisa ediciones hechas desde la API. Limitación documentada: si se borró un producto desde la API, la recarga lo vuelve a crear. |
| I10 | impl | Usuarios semilla en la recarga | Se crean solo si no existen; la recarga no restablece la contraseña | Aceptada | Si soporte reseteó una clave (D2), una recarga no debe revertirla. |
| I11 | impl | Implementar JWT en NestJS | `@nestjs/jwt` 11 con un `JwtAuthGuard` propio, **sin Passport** | Aceptada | Menos dependencias y menos indirección; el flujo completo (extraer Bearer → verificar HS256 → adjuntar el usuario) cabe en un archivo y es fácil de explicar en la defensa. |
| I12 | impl | Login seguro (D6) | Si el usuario no existe, se compara igual contra un hash bcrypt de relleno | Aceptada | Sin esto, el tiempo de respuesta delata qué usuarios existen aunque el mensaje sea el mismo. Medido: 0,047 s en ambos casos. |
| I13 | impl | Endpoints de auth | Añadir `GET /auth/me` (protegido) | Aceptada | Sirve para verificar el token y el guard, y el front puede usarlo para confirmar la sesión. |
