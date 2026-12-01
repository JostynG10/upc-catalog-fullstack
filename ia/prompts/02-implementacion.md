# 02 — Sesión de implementación (Claude Code): prompts y extractos

- **Herramienta:** Claude Code (CLI) con Claude Opus 5.5, en el repositorio.
- **Fecha:** 2026-12-01, de 12:10 a 15:40 hora Colombia.
- **Dinámica:** tras el prompt de arranque ([`01-arranque.md`](01-arranque.md)), el candidato dirigió la sesión fase por fase: revisaba los resultados, hacía push y daba paso a la siguiente fase. La IA hacía commit al terminar cada paso.

> Los prompts del candidato están **textuales**. Las respuestas de la IA aparecen como **extractos resumidos**.

---

## Prompt 2 — Aprobación del plan

> Si, apruebo

**IA:** creó la estructura (`.gitignore`, `.env`, `AGENTS.md`, `CLAUDE.md`, `ia/`), generó `api/` y `web/` y levantó Postgres.

### Pregunta de la IA al candidato (decisión I2)

La CLI de Nest generó **NestJS 12** (ESM puro, Vitest, telemetría `@nestjs/observe`). La IA preguntó:

> "¿Con qué versión de NestJS seguimos?"
> - NestJS 11 + Jest (Recomendado)
> - NestJS 12 + Vitest
> - NestJS 12 + Jest

**Candidato:** eligió **"NestJS 11 + Jest (Recomendado)"**. Motivo: HU-E1 pide Jest literalmente y CommonJS reduce la fricción con Prisma y class-validator. Además, la IA **no** ejecutó `npx @nestjs/observe link`, que sugería la CLI (registro en un servicio externo no solicitado).

## Prompt 3 — Corrección de finales de línea

> Listo, Pusheado. Agrega el atributo para el aviso de la conversion de LF a CRLF.

**IA:** añadió `.gitattributes` (`* text=auto eol=lf`, binarios marcados). `git add --renormalize .` no cambió nada y el aviso desapareció.

## Prompt 4 — F1: modelo y carga (HU-01)

> Listo, hice el push. Continua con el siguiente paso

**IA (extracto):**
- Fijó **Prisma 6.19.3**: `latest` era una RC de la 8 y la 7 exige driver adapters (I3).
- `char(12)` con `CHECK` escritos a mano en la migración (D1, I5).
- Plan de carga como función pura, verificado contra el CSV real.
- Resultado verificado dos veces: `categorías=5, subcategorías=17, productos=108, rechazados=11, duplicados=1, filas_origen=120`.

## Prompt 5 — F2: autenticación (HU-03)

> Si, continua

**IA (extracto):**
- JWT HS256 con `@nestjs/jwt` y un guard propio, sin Passport (I11).
- Mensaje único en el login y hash de relleno para igualar los tiempos de respuesta (I12).
- 16 casos de curl, entre ellos token manipulado, firmado con otro secreto, `alg: none` y expirado.

## Prompt 6 — F3: API de productos (HU-02 / HU-04)

> Si, continua con el siguiente

**IA (extracto):**
- Filtro global con `errorId` (D9).
- CRUD con validación por campo, 409 por la restricción UNIQUE, 405 en `GET /:id/delete` y auditoría fijada por el servidor (I14).
- Smoke test de 30 casos, incluido el 500 con la BD detenida.
- Incidente: Docker detuvo el contenedor de la BD y la API se colgó al arrancar → `/health` con tiempo límite de 2 s (I17).

## Prompt 7 — F4: front

> Listo, continua con el siguiente

**IA (extracto):**
- Leyó primero la documentación de Next 16 incluida en `node_modules` (lo pide `web/AGENTS.md`) y aplicó el patrón `Suspense` + `useParams` de Cache Components (I21).
- Verificó en Chrome con ambos roles, incluido el 409 por carrera y el 401 con un token falsificado. Las capturas de pantalla fallaban (ventana en segundo plano), así que verificó por DOM.

## Prompt 8 — F5/F6: extras y cierre

> Si, continua

**IA (extracto):**
- Servicio `api` en docker compose (perfil `app`) con healthcheck contra `/health`: queda **healthy**.
- Tests e2e con supertest (7) y README final.
- **Prueba en limpio** desde un `git clone` nuevo tras `docker compose down -v`, siguiendo solo el README: todo verde.
