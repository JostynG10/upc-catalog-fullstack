# 03 — Alertas de GitGuardian (falsos positivos)

- **Herramienta:** Claude Code (CLI) con Claude Opus 5.5, en el repositorio.
- **Fecha:** 2026-12-01, 16:04 hora Colombia (después del push de F6).
- **Contexto:** GitGuardian (escáner de secretos del repo en GitHub) generó 3 alertas. El candidato las analizó y las clasificó como falsos positivos antes de pedir que se documentaran.
- **Resultado:** decisión I23 en [`../decisiones.md`](../decisiones.md), una línea en "Supuestos y decisiones" del README y una entrada en la bitácora. Sin cambios de código ni reescritura del historial.

## Prompt (textual)

> GitGuardian (escáner de secretos del repo en GitHub) generó 3 alertas que analicé y son falsos positivos. No cambies código ni reescribas el historial; solo documéntalo:
>
> Alertas:
> 1. "Generic High Entropy Secret" en api/src/auth/auth.service.spec.ts: 'otro-secreto-cualquiera-123', un secreto ficticio del test de D3.
> 2. "Generic Password" en api/src/load/load.service.ts: 'Admin123!', credencial semilla exigida por el enunciado (sección 7 del PDF) y guardada con bcrypt.
> 3. "Generic Password" en api/test/app.e2e-spec.ts: 'mala', la contraseña incorrecta a propósito del test de 401.
>
> Tareas:
> 1. Añade una fila en ia/decisiones.md (siguiente número de la serie impl). Origen: "seguridad / GitGuardian".
>    - Clasificación: falsos positivos (credenciales públicas de prueba y valores ficticios de tests).
>    - Acción: se marcan en GitGuardian como "test credential / false positive".
>    - Descartado:
>      - Reescribir el historial: no hay secretos reales y destruiría el historial evaluado.
>      - Mover a variables de entorno: el .env va versionado por requisito, así que solo movería la alerta.
>    - Si alerta por el .env, aplica el mismo criterio.
> 2. En el README raíz, en "Supuestos y decisiones", una línea: las credenciales del seed y el .env son de prueba y se versionan a propósito; en producción irían en un gestor de secretos.
> 3. Guarda este prompt textual en ia/prompts/ con el siguiente número disponible.
> 4. Actualiza ia/bitacora.md y haz un commit: docs(ia): documentar alertas de GitGuardian como falsos positivos

## Lo que hizo la IA

- Añadió la decisión **I23**, con origen "seguridad / GitGuardian", la clasificación, la acción y las dos alternativas descartadas con su motivo.
- Añadió en el README, sección "Supuestos y decisiones", la línea sobre las credenciales de prueba versionadas a propósito.
- Guardó este prompt (`03-gitguardian.md`) y registró el bloque en la bitácora.
- No tocó código ni historial. El paso de marcar las alertas en GitGuardian lo hace el candidato en su panel.
