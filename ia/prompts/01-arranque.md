# 01 — Prompt de arranque de la implementación (Claude Code)

- **Herramienta:** Claude Code (CLI) con Claude Opus 5.5, ejecutándose en el repositorio.
- **Fecha:** 2026-12-01, 12:10 hora Colombia.
- **Objetivo:** arrancar la fase F0 (setup) con reglas de trabajo, calidad y continuidad entre IAs.

## Prompt (textual)

> Vamos a resolver una prueba técnica full-stack con plazo límite **hoy, 1 de diciembre de 2026, a las 11:00 p. m. hora Colombia** (10:00 p. m. El Salvador). Trabajarás conmigo de principio a fin en este repositorio.
>
> ## Contexto que debes leer primero (en este orden)
> 1. `ia/plans/00-analisis-inicial.md`: análisis previo con **todas las decisiones ya tomadas** (trampas de las historias de usuario, política de carga del CSV, modelo de datos, endpoints, cronograma). Es la fuente de verdad. Si crees que una decisión está mal, dímelo antes de cambiarla.
> 2. `PruebaTecnica_Productos_UPC.pdf`: enunciado oficial.
> 3. `data/productos.csv`, `docker-compose.yml`, `.env.example` y `README.md` (el README del paquete; luego lo reemplazaremos).
>
> ## Reglas de trabajo (obligatorias)
> - **Stack:** NestJS + TypeScript en `api/` (puerto 3000), Next.js (App Router) + TypeScript en `web/` (puerto 3001), PostgreSQL con el `docker-compose.yml` entregado (puedes extenderlo, no reemplazarlo). ORM: **Prisma**.
> - **Commits pequeños y frecuentes** con Conventional Commits en español (`feat(auth): ...`, `fix(front): ...`, `docs(ia): ...`, `chore: ...`, `test: ...`). Un commit por cada paso funcional. Nunca hagas commit de código que no compile. Haz commit tú mismo al terminar cada paso, sin esperar a que te lo pida, y yo hago push.
> - **Continuidad entre IAs:** el trabajo debe poder retomarse en cualquier momento por otra sesión u otra herramienta (Codex, Cursor, Copilot) sin perder contexto. Para eso:
>   - `AGENTS.md` en la raíz: instrucciones para cualquier agente (stack, comandos, estructura, convenciones, reglas de commits, dónde están las decisiones y el estado). Que sea corto, concreto y esté siempre actualizado.
>   - `CLAUDE.md` en la raíz, con una sola línea: `@AGENTS.md`.
>   - `ia/plans/01-plan-implementacion.md`: plan por fases con checkboxes `- [ ]` y criterios de aceptación de cada HU. Marca `[x]` al completar cada tarea.
>   - `ia/bitacora.md`: registro cronológico. Por cada bloque de trabajo anota la hora, qué se hizo, el commit, problemas encontrados y **siguiente paso exacto**. Actualízalo antes de cada commit relevante.
>   - `ia/decisiones.md`: tabla con lo que la IA propuso, si se **aceptó, modificó o descartó** y por qué. Inicialízala con las decisiones D1–D14 del análisis. Añade una entrada cada vez que yo corrija o rechace algo tuyo.
>   - `ia/prompts/`: guarda en archivos numerados (`01-arranque.md`, `02-...`) los prompts importantes que te dé, incluido este, y extractos relevantes de tus respuestas.
>   - `ia/README.md`: resumen de las herramientas usadas (Claude en claude.ai para el análisis y [herramienta] para la implementación) y de la metodología: plan, implementación por fases, revisión humana y registro de decisiones.
> - **Calidad:**
>   - Arquitectura modular en NestJS (`auth`, `users`, `catalog`/`categories`, `products`, `load`/`seed`, `health`).
>   - DTOs con `class-validator`, `ValidationPipe` global (whitelist + forbidNonWhitelisted, excepto el campo `token`, que se descarta), filtro global de excepciones con `errorId`.
>   - Config con `@nestjs/config` y validación del `.env`.
>   - En el front: cliente HTTP centralizado, manejo de 401 (redirige al login) y 403, estados de carga y error.
> - **Verifica antes de dar algo por hecho:** ejecuta los comandos (build, migraciones, seed, curl a los endpoints) y muéstrame el resultado. No asumas que funciona.
> - **Tiempo:** respeta el cronograma de la sección 8 del análisis. Si una fase se atrasa más de 30 minutos, avísame y propón qué recortar. Lo obligatorio (HU-01 a HU-04) va antes que cualquier extra. A las 22:30 se congela el código.
>
> ## Tarea de esta primera fase (F0), en este orden
> 1. Lee los archivos indicados y confírmame en 5–10 líneas lo que entendiste, más cualquier duda o desacuerdo con el análisis.
> 2. Escribe `ia/plans/01-plan-implementacion.md` (plan detallado por fases con checkboxes y hora objetivo) y espera mi visto bueno.
> 3. Con el visto bueno:
>    - Crea `.gitignore` (node_modules, dist, .next, coverage; **no** ignores `.env`, que debe ir al repo).
>    - Copia `.env.example` a `.env`, añadiendo `JWT_EXPIRES_IN=8h`, `CORS_ORIGIN=http://localhost:3001`, `ENABLE_LOAD_ENDPOINT=false` y las variables del front.
>    - Crea `AGENTS.md`, `CLAUDE.md`, `ia/README.md`, `ia/bitacora.md`, `ia/decisiones.md` y `ia/prompts/01-arranque.md` (este prompt).
>    - Crea un `README.md` raíz provisional.
>    - Haz el commit `chore: estructura inicial del repositorio y documentación de IA`.
> 4. Crea `api/` con Nest CLI y `web/` con create-next-app (TypeScript, ESLint, App Router, puerto 3001). Commits separados.
> 5. Levanta Postgres (`docker compose up -d`) y verifica que esté healthy.
> 6. Actualiza la bitácora con el siguiente paso (F1: modelo y carga) y detente para que yo haga push.

## Extracto de la respuesta de la IA

**Comprobación del CSV:** la IA recalculó los números y coinciden con el análisis: 108 filas cargadas, 11 rechazadas (Ids 101, 103–105, 112–118), 1 duplicada (Id 2), 5 categorías y 17 subcategorías.

**Dudas y desacuerdos que planteó:**
1. La carpeta existente y la que exige el PDF es `ia/planes/`, no `ia/plans/`. El plan se escribió en `ia/planes/01-plan-implementacion.md`.
2. Si CORS no incluye `X-Jwt-Secret` en los `allowedHeaders`, un cliente que envíe el header queda bloqueado en el preflight (D3 + D12). Se añade (T6).
3. Para D8 propuso que `GET /products/:id/delete` responda 405 con un mensaje que indique usar `DELETE` (T7).
4. Prisma no modela `CHECK`: se añade a mano en `migration.sql` (T3). Si Prisma 7 complica la integración, se fija la versión 6 (T2).
5. F0 empezó a las 12:10; el resto del cronograma se mantiene.

**Respuesta del candidato:** "Si, apruebo". Todas las propuestas se aceptaron (ver `ia/decisiones.md`).
