# 05 — Auditoría del backend (solo lectura)

- **Herramienta:** Claude Code (CLI) con Claude Opus 5.5, en el repositorio.
- **Fecha:** 2026-12-01, hacia las 18:00 hora Colombia (después de los ajustes de cierre, commit `a566ea6`).
- **Contexto:** el candidato pidió una auditoría de `api/` como revisor senior, en una sesión de **solo lectura** paralela a la de implementación: sin cambios de código ni commits.
- **Independencia:** se ejecutó en una sesión **nueva y distinta**, iniciada solo para esta auditoría, sin el historial ni el contexto de la sesión que implementó el código. El revisor no evaluó código escrito por él mismo y partió únicamente del repositorio, el PDF y la documentación de `ia/`. La auditoría del front se hizo en otra sesión independiente ([`06-auditoria-frontend.md`](06-auditoria-frontend.md)).
- **Resultado:** el informe [`../auditorias/backend.md`](../auditorias/backend.md), con 20 hallazgos (ninguno crítico ni alto) y un plan de correcciones de unos 75 min. Qué se aplica lo decide el candidato, y la sesión de implementación lo registra en [`../decisiones.md`](../decisiones.md) y [`../bitacora.md`](../bitacora.md).

## Prompt (textual)

> Actúa como un revisor senior de backend (NestJS, Prisma, PostgreSQL, seguridad). Vas a auditar el backend de una prueba técnica. Esta sesión es de SOLO LECTURA: no modifiques código, configuración ni dependencias, y no hagas commits (otra sesión trabaja en paralelo en el mismo repo).
>
> Contexto que debes leer primero:
> - AGENTS.md
> - PruebaTecnica_Productos_UPC.pdf
> - ia/planes/00-analisis-inicial.md
> - ia/decisiones.md
>
> Las decisiones D1–D14 e I1–I23 son INTENCIONALES (corrigen prácticas inseguras pedidas por un PO no técnico). No las reportes como bugs, pero si crees que alguna está mal razonada o mal implementada, puedes cuestionarla con argumentos.
>
> Alcance: api/ completo (src, prisma/schema y migraciones, test/, package.json, configuración) y el servicio api del docker-compose.yml.
>
> Revisa al menos:
> 1. Cumplimiento funcional de HU-01 a HU-04 y de los extras HU-E1 y HU-E2 frente al PDF. Para cada criterio de aceptación, indica si se cumple y dónde.
> 2. Seguridad: autenticación y JWT, guards y roles, validación de entrada, inyección, exposición de errores, CORS, secretos, enumeración de usuarios, rate limiting.
> 3. Correctitud: carga idempotente, transacciones, condiciones de carrera, manejo de errores de Prisma, fechas UTC, PUT frente a PATCH, casos límite (ids inválidos, body vacío, tipos incorrectos, UPC con espacios o ceros a la izquierda).
> 4. Arquitectura y calidad: separación de módulos, responsabilidades, duplicación, nombres, tipado, código muerto.
> 5. Base de datos: modelo, índices, restricciones, migraciones reproducibles.
> 6. Pruebas: qué cubren, qué falta y si hay tests frágiles.
> 7. Operación: README (¿se levanta en limpio siguiendo los pasos?), .env, docker, /health.
>
> Puedes EJECUTAR comandos de verificación que no modifiquen el código: npm test, npm run test:e2e (la BD debe estar levantada), npm run lint (sin --fix), npm run build, curl a la API. No ejecutes db:reset ni nada que borre datos sin preguntarme.
>
> Entregable: crea SOLO estos dos archivos:
> - ia/prompts/05-auditoria-backend.md: este prompt, textual.
> - ia/auditorias/backend.md, con:
>   - Resumen ejecutivo (5 líneas) y una calificación del 1 al 10 por área.
>   - Tabla de hallazgos: ID (B-01…) | Severidad (Crítica / Alta / Media / Baja / Nit) | Área | Archivo:línea | Problema | Impacto | Propuesta concreta | Esfuerzo estimado (min) | ¿Aplicar antes de la entrega? (sí / no, con motivo).
>   - Lista de lo que está bien hecho (para defenderlo).
>   - 5 preguntas difíciles que un entrevistador podría hacer sobre este backend, con la respuesta sugerida.
> Ordena los hallazgos por severidad. Sé concreto: cita el código y no rellenes con hallazgos genéricos.

## Lo que hizo la IA (extracto)

| # | Paso | Resultado verificado |
|---|---|---|
| 1 | Lectura del contexto | AGENTS.md, el PDF, el análisis inicial, `decisiones.md` y la última entrada de la bitácora. Después, todo `api/` (src, schema, migración, tests, configuración, Dockerfile) y el servicio `api` del compose |
| 2 | Tests, build y lint | `npm test` 45/45, `npm run test:e2e` 8/8, `npm run build` OK y eslint sin `--fix` sin errores ni advertencias |
| 3 | Base de datos | Los 4 CHECK propios están en `pg_constraint`. Hay 108 productos y `raw_productos` tiene 108 filas cargadas, 11 rechazadas y 1 duplicada |
| 4 | Unos 35 curl contra la API compilada | Ids raros, body vacío, de tipo incorrecto, malformado o enorme; inyección en el login; `alg: none`; CORS desde otro origen; tiempo del login (0,047 s exista o no el usuario); 30 intentos de login seguidos |
| 5 | Hallazgos principales | Ver la lista de abajo |
| 6 | Decisiones cuestionadas | Ver la lista de abajo. Se plantean con argumentos, no como bugs |
| 7 | Sospecha descartada tras comprobarla | Que el mensaje del parser JSON devolviera o registrara la contraseña. Un JSON malformado solo devuelve la posición del error, y el log no contiene la contraseña |

**Hallazgos principales (paso 5):**
- **B-01 (Media):** la recarga duplica un producto si su UPC se editó desde la API. Con Docker ocurre en cada reinicio.
- **B-02 (Media):** un body de más de 100 KB devuelve 500 en vez de 413.
- **B-03 (Media):** el login no limita los intentos.
- **B-04 (Baja):** `/products/1e2` y `/products/0x10` se aceptan como ids válidos.
- **B-05 (Baja):** un PUT sin `upcDescription` conserva la descripción anterior.

**Decisiones cuestionadas (paso 6):**
- **I9:** usa como identidad del producto el UPC, que es editable, en vez de la línea del CSV.
- **D14 + I9:** si se activa `POST /load`, un anónimo puede resucitar productos borrados.

### Qué ajustó la IA respecto al pedido, y por qué

- **Lint:** `npm run lint` incluye `--fix` en `package.json`, así que ejecutarlo habría modificado archivos y roto la regla de solo lectura. Se ejecutó `npx eslint` con el mismo patrón y sin `--fix`, y el script quedó reportado como hallazgo (B-12).
- **API temporal:** no había ninguna API escuchando en el puerto 3000, así que se levantó `node dist/main` solo para los curl y se detuvo al terminar.
- **Datos:** solo se enviaron escrituras que fallan (400, 401, 403, 404 y 409, más el body de 200 KB, que devolvió 500: B-02). El único dato que cambió fue el producto de prueba que el propio e2e crea y borra (UPC `999000000001`). No se ejecutó `db:reset` ni `seed`.
- **Archivos:** solo se crearon los dos pedidos. `npm run build` regeneró `api/dist/`, que está en `.gitignore`.

### Estado final

Informe en [`../auditorias/backend.md`](../auditorias/backend.md) con:
- las notas por área, de 7 a 9;
- el cumplimiento HU por HU;
- los 20 hallazgos ordenados por severidad;
- lo que está bien hecho;
- 5 preguntas para la defensa;
- un plan de correcciones de unos 75 min.

`git status` solo muestra los dos archivos nuevos. Queda pendiente que el candidato decida qué hallazgos aplicar.
