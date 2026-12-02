# AGENTS.md — Instrucciones para cualquier agente (Claude, Codex, Cursor, Copilot)

Prueba técnica full-stack: **Catálogo de Productos UPC**. Plazo: **2026-12-01, 22:30 hora Colombia (congelar código)**; entrega a las 23:00 COL (22:00 SV).

**Estado (2026-12-01 15:40):** todas las fases (F0–F6) terminadas: HU-01 a HU-04 y los extras HU-E1, HU-E2 y HU-E3. Verificado en limpio desde un `git clone` nuevo. Ajustes de cierre posteriores (I24–I30): login solo por POST, `JWT_SECRET` aleatorio, guía de pruebas y colección de Postman (`docs/`). Cualquier cambio posterior es opcional; antes de tocar nada, lee la última entrada de `ia/bitacora.md`.

## Antes de tocar código (en este orden)
1. `ia/bitacora.md` → última entrada: estado actual y **siguiente paso exacto**.
2. `ia/planes/01-plan-implementacion.md` → fases con checkboxes; marca `[x]` al terminar.
3. `ia/planes/00-analisis-inicial.md` → **fuente de verdad** de las decisiones (D1–D14), el modelo de datos y la política de carga del CSV. No cambies una decisión sin consultarlo con el humano.
4. `ia/decisiones.md` → qué propuso la IA y qué se aceptó, modificó o descartó.

## Stack
- `api/`: NestJS + TypeScript + Prisma, puerto **3000**.
- `web/`: Next.js (App Router) + TypeScript, puerto **3001**.
- PostgreSQL 16 con el `docker-compose.yml` de la raíz (se puede extender, no reemplazar).
- Un **único `.env` en la raíz** (versionado a propósito). La API y el front lo leen desde `../.env`.

## Comandos
```bash
docker compose up -d && docker compose ps     # BD (healthy)
cd api && npm install && npm run db:migrate && npm run seed && npm run start:dev   # npm install ejecuta prisma generate
cd web && npm install && npm run dev          # http://localhost:3001
cd api && npm test && npm run test:e2e        # 73 unitarios + 13 e2e (e2e requiere BD + seed)
cd api && npm run lint                        # solo verifica (lint:fix corrige)
docker compose --profile app up -d --build    # opcional: API en contenedor con healthcheck /health
```
(Actualiza esta sección cuando cambien los scripts.)

## Estructura
```
api/      NestJS: módulos auth, users, categories, products, load (CSV + seed), health, prisma, common (filtro, pipes, interceptor, utils)
web/      Next.js: app/login, app/(app)/products (protegidas), components/, lib/api.ts (cliente HTTP centralizado), lib/use-session.ts
          (Next 16: lee web/AGENTS.md y node_modules/next/dist/docs antes de cambiar el front)
data/     productos.csv (entrada oficial, no modificar)
ia/       documentación de uso de IA (obligatoria): README, planes/, prompts/, bitacora, decisiones
```

## Convenciones
- Código y nombres en inglés. Comentarios, documentación y mensajes al usuario en español.
- API: DTOs con `class-validator`; `ValidationPipe` global (whitelist + forbidNonWhitelisted; el campo `token` del body se descarta antes de validar); filtro global de excepciones con `errorId`; nunca se expone el detalle técnico.
- Fechas siempre en `YYYY-MM-DDTHH:mm:ssZ` (UTC, sin milisegundos).
- Auth: login **solo** por `POST /auth/login` (el GET responde 405, D5 opción A); token **solo** en `Authorization: Bearer` (el `token` del body no autentica, D7); `X-Jwt-Secret` se acepta y se ignora; roles `admin` (CRUD) y `manager` (solo GET → 403 al escribir).
- No mantener compatibilidad con los puntos inseguros del enunciado: documentar cada diferencia en el README (sección 2) y en `ia/decisiones.md`.
- Front: todo pasa por el cliente HTTP centralizado; el 401 redirige a `/login` y el 403 muestra un mensaje; estados de carga y error en cada pantalla.

## Commits
- Conventional Commits **en español**: `feat(auth): ...`, `fix(web): ...`, `docs(ia): ...`, `chore: ...`, `test: ...`.
- Commits pequeños, uno por paso funcional. **Nunca hagas commit de código que no compile** (`npm run build` en api/web).
- El agente hace el commit; el humano hace el push.
- Antes de cada commit relevante, actualiza `ia/bitacora.md` (hora, qué se hizo, problemas, siguiente paso) y los checkboxes del plan.
- Si el humano corrige o rechaza algo, añade una fila a `ia/decisiones.md`.

## Verificación
No des nada por hecho: ejecuta build, migraciones, seed y curl a los endpoints, y registra el resultado.
Resumen esperado del seed: `categorías=5, subcategorías=17, productos=108, rechazados=11, duplicados=1, filas_origen=120`.

## Notas técnicas
- **Prisma 6.19.3** (no 7/8): `api/prisma.config.ts` carga `../.env`. Restricciones `CHECK` escritas a mano en `prisma/migrations/*_init/migration.sql`; si regeneras la migración, consérvalas.
- En Git Bash usa `MSYS_NO_PATHCONV=1 docker exec ...` para rutas del contenedor.
- Si la API se queda colgada al arrancar, revisa que el contenedor de la BD esté arriba (`docker compose ps`).
- Contrato de error: `{ statusCode, error, message, errors?, errorId, timestamp, path }`; `errors` es `{ campo: mensaje }` en los 400 de validación y en el 409 de UPC.
- Tests: `cd api && npm test` (Jest). Verificar SIEMPRE también con `npx tsc -p tsconfig.json --noEmit`: `nest build` emite aunque haya errores de tipos.
- `:id` de productos: usar `@RawParam('id', ParseIdPipe)`, no `@Param` (la ValidationPipe global convertiría `1e2` en 100).
- `POST /auth/login` tiene límite de 10 intentos por minuto y por IP (429); los e2e que agoten el límite deben usar su propia instancia de la app.
- Auditorías y su resolución: `ia/auditorias/`.
