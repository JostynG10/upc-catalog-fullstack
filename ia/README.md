# Uso de IA en esta prueba

## Herramientas

| Herramienta | Modelo | Uso |
|---|---|---|
| Claude en claude.ai | Claude Opus 5.5 | Análisis previo del enunciado y del CSV, detección de trampas en las historias de usuario y decisiones D1–D14 ([`planes/00-analisis-inicial.md`](planes/00-analisis-inicial.md)). |
| Claude Code (CLI, agente en el repositorio) | Claude Opus 5.5 | Plan de implementación, scaffolding, código de la API y del front, verificación (build, migraciones, curl) y commits. |

## Metodología

1. **Análisis antes del código.** En una sesión aparte se leyó el PDF y se analizaron las 120 filas del CSV. Resultado: un documento de decisiones que se convirtió en la fuente de verdad.
2. **Plan por fases** ([`planes/01-plan-implementacion.md`](planes/01-plan-implementacion.md)), con checkboxes, hora objetivo y criterios de aceptación por HU. La IA lo propuso y el candidato lo aprobó antes de empezar.
3. **Implementación por fases** con commits pequeños (Conventional Commits en español). La IA hace el commit y el humano revisa y hace push.
4. **Revisión humana** en cada fase. Toda corrección o rechazo queda en [`decisiones.md`](decisiones.md) (aceptado, modificado o descartado, y por qué).
5. **Verificación explícita:** ninguna funcionalidad se da por terminada sin ejecutarla (build, seed, curl) y registrar el resultado en [`bitacora.md`](bitacora.md).
6. **Continuidad entre IAs:** `AGENTS.md` (y `CLAUDE.md` → `@AGENTS.md`) más la bitácora permiten que otra sesión u otra herramienta retome el trabajo sin perder contexto.

## Contenido de esta carpeta

| Ruta | Qué contiene |
|---|---|
| `planes/00-analisis-inicial.md` | Análisis y decisiones D1–D14 |
| `planes/01-plan-implementacion.md` | Plan por fases con su estado |
| `prompts/` | Prompts importantes, numerados, con extractos de las respuestas |
| `bitacora.md` | Registro cronológico del trabajo |
| `decisiones.md` | Propuestas de la IA y su resultado (aceptada, modificada o descartada) |
