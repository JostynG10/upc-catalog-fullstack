# Uso de IA en esta prueba

## Herramientas

| Herramienta | Modelo | Uso |
|---|---|---|
| Claude en claude.ai | Claude Opus 5.5 | Análisis previo del enunciado y de las 120 filas del CSV, detección de las trampas de las historias de usuario y decisiones D1–D14 ([`planes/00-analisis-inicial.md`](planes/00-analisis-inicial.md)). Después, **revisión externa** de la entrega, que motivó los ajustes de cierre (prompt 04) y la evaluación del modelo de sesión (I34). |
| Claude Code (CLI, agente en el repositorio) | Claude Opus 5.5 | Plan de implementación, código de la API y del front, pruebas, verificación (build, migraciones, curl) y commits. |
| Claude in Chrome (extensión del navegador) | — | Pruebas del front en el navegador real durante la implementación, las auditorías y la verificación final. |

### Sesiones

| Sesión | Herramienta | Prompts |
|---|---|---|
| Análisis del enunciado y del CSV | Claude en claude.ai | [`00-chat-analisis.md`](prompts/00-chat-analisis.md) |
| Implementación (F0–F6), ajustes de cierre, triaje y verificación final | Claude Code (una sesión continua) | [`01`](prompts/01-arranque.md), [`02`](prompts/02-implementacion.md), [`03`](prompts/03-gitguardian.md), [`04`](prompts/04-ajustes-cierre.md), [`07`](prompts/07-triaje-auditorias.md), [`08`](prompts/08-verificacion-final.md) |
| Revisión externa de la entrega | Claude en claude.ai | Su resultado se aplicó con el prompt [`04`](prompts/04-ajustes-cierre.md) e I34 |
| Auditoría del backend (solo lectura) | Claude Code, sesión **nueva e independiente** | [`05-auditoria-backend.md`](prompts/05-auditoria-backend.md) |
| Auditoría del front (solo lectura) | Claude Code + Claude in Chrome, sesión **nueva e independiente** | [`06-auditoria-frontend.md`](prompts/06-auditoria-frontend.md) |

## Metodología

1. **Análisis antes del código.** En una sesión aparte se leyó el PDF y se analizó el CSV fila por fila. Resultado: un documento de decisiones que fue la fuente de verdad de toda la implementación.
2. **Plan por fases** ([`planes/01-plan-implementacion.md`](planes/01-plan-implementacion.md)), con checkboxes, hora objetivo y criterios de aceptación por HU. La IA lo propuso y el candidato lo aprobó antes de escribir código.
3. **Implementación por fases** (F0 setup → F1 carga → F2 auth → F3 API → F4 front → F5 extras → F6 cierre) con commits pequeños en Conventional Commits en español. La IA hacía el commit; el candidato revisaba el resultado de cada fase, hacía push y daba paso a la siguiente.
4. **Revisión humana y decisiones explícitas.** Cuando una decisión era del candidato (p. ej. NestJS 11 + Jest frente a NestJS 12 + Vitest), la IA preguntó con opciones y una recomendación. Todo lo propuesto, aceptado, modificado o descartado está en [`decisiones.md`](decisiones.md) (D1–D14 del análisis, I1–I34 de la implementación).
5. **Verificación explícita:** nada se dio por terminado sin ejecutarlo. Hubo smoke tests con curl (30 casos), pruebas en Chrome con ambos roles, 73 tests unitarios y 13 e2e, una colección de Postman ejecutada contra la API, y una prueba final en limpio desde un `git clone` nuevo con la BD recreada. Los resultados están en [`bitacora.md`](bitacora.md).
6. **Auditorías antes de entregar:** la IA auditó el backend y el front en **dos sesiones nuevas e independientes**, de solo lectura y **sin el contexto ni el historial de la sesión que implementó el código** (el revisor no evaluó código escrito por él mismo; partió solo del repositorio, el PDF y `ia/`; ver la cabecera de los prompts [05](prompts/05-auditoria-backend.md) y [06](prompts/06-auditoria-frontend.md)) ([`auditorias/`](auditorias/)); el candidato hizo el triaje (qué aplicar, en qué orden y qué dejar como mejora futura), añadió un hallazgo propio (UX-01) y la IA aplicó lo decidido con un commit por hallazgo. Cada reporte termina con una sección "Resolución".
7. **Continuidad entre IAs:** `AGENTS.md` (y `CLAUDE.md` → `@AGENTS.md`), la bitácora con el "siguiente paso exacto" y el plan con checkboxes permiten que otra sesión u otra herramienta (Codex, Cursor, Copilot) retome el trabajo sin perder contexto.

## Qué se aceptó, modificó o descartó (resumen)

- **Aceptado:** las 14 decisiones del análisis (D1–D14): corregir lo inseguro de las historias manteniendo la intención de negocio.
- **Modificado por el candidato tras una revisión externa (Claude en claude.ai):** D5 pasó de la opción B (GET de login deprecated) a la A (solo POST; el GET responde 405), porque las credenciales nunca deben viajar en la URL. Se descartó aceptar el token del body como respaldo (I25), se cambió el `JWT_SECRET` por uno aleatorio (I28) y se quitaron flags de Next sin uso (I29).
- **Modificado por el contexto:**
  - El prompt de arranque decía `ia/plans/`; se usó `ia/planes/`, como exige el PDF (I1).
  - Las versiones `latest` de NestJS, Prisma y `@nestjs/config` se sustituyeron por versiones estables compatibles (I2, I3, I7).
- **Descartado:**
  - El scaffold de NestJS 12 con telemetría `@nestjs/observe`; no se ejecutó el registro en el servicio externo que sugería la CLI.
  - `window.confirm` para eliminar, sustituido por un diálogo propio (I20).
  - `next/font/google`, porque hacía depender el build de internet (I22).
- **Detectado durante la verificación y corregido:**
  - Un id fuera de rango llegaba a la BD y daba 500 → 400 (I16).
  - La API se colgaba si la BD estaba caída → `/health` con tiempo límite (I17).
  - Mensajes de validación en el orden incorrecto.
  - Una advertencia de lint por `window.location.assign`.

## Contenido de esta carpeta

| Ruta | Qué contiene |
|---|---|
| `planes/00-analisis-inicial.md` | Análisis y decisiones D1–D14 |
| `planes/01-plan-implementacion.md` | Plan por fases con su estado final |
| `prompts/00-chat-analisis.md` | Sesión de análisis en claude.ai |
| `prompts/01-arranque.md` | Prompt de arranque de la implementación (textual) |
| `prompts/02-implementacion.md` | Prompts de la sesión de implementación y extractos de las respuestas |
| `prompts/03-gitguardian.md` | Documentación de las alertas de GitGuardian como falsos positivos |
| `prompts/04-ajustes-cierre.md` | Ajustes de cierre tras la revisión externa (D5 → opción A, guía de pruebas, Postman, secreto, flags) |
| `prompts/05-auditoria-backend.md` · `prompts/06-auditoria-frontend.md` | Prompts de las auditorías de solo lectura |
| `prompts/07-triaje-auditorias.md` | Triaje del candidato y aplicación de los hallazgos |
| `prompts/08-verificacion-final.md` | Verificación final desde un `git clone` de GitHub, siguiendo el README como el evaluador |
| `auditorias/backend.md` · `auditorias/frontend.md` | Reportes de auditoría con su sección "Resolución" |
| `bitacora.md` | Registro cronológico: qué se hizo, cómo se verificó, problemas y siguiente paso |
| `decisiones.md` | Propuestas de la IA y su resultado (aceptada, modificada o descartada) |
