# 06 — Auditoría del front (solo lectura)

- **Herramienta:** Claude Code (CLI) con Claude Opus 5.5, en el repositorio, con Claude in Chrome para las pruebas en el navegador.
- **Fecha:** 2026-12-01, hacia las 18:20 hora Colombia (después de la auditoría del backend, commit `3232d1e`).
- **Contexto:** el candidato pidió una auditoría de `web/` como revisor senior, en una sesión de **solo lectura** paralela a la de implementación: sin cambios de código ni commits.
- **Independencia:** se ejecutó en una sesión **nueva y distinta**, iniciada solo para esta auditoría, sin el historial ni el contexto de la sesión que implementó el código. El revisor no evaluó código escrito por él mismo y partió únicamente del repositorio, el PDF y la documentación de `ia/`. La auditoría del backend se hizo en otra sesión independiente ([`05-auditoria-backend.md`](05-auditoria-backend.md)).
- **Resultado:** el informe [`../auditorias/frontend.md`](../auditorias/frontend.md), con 16 hallazgos (ninguno crítico ni alto; 2 de severidad media) y un plan de correcciones de unos 75 min. Qué se aplica lo decide el candidato, y la sesión de implementación lo registra en [`../decisiones.md`](../decisiones.md) y [`../bitacora.md`](../bitacora.md).

## Prompt (textual)

> Actúa como un revisor senior de frontend (Next.js App Router, React, TypeScript, seguridad web, UX y accesibilidad). Vas a auditar el front de una prueba técnica. Esta sesión es de SOLO LECTURA: no modifiques código, configuración ni dependencias, y no hagas commits (otra sesión trabaja en paralelo en el mismo repo).
>
> Contexto que debes leer primero:
> - AGENTS.md (y web/AGENTS.md)
> - PruebaTecnica_Productos_UPC.pdf
> - ia/planes/00-analisis-inicial.md
> - ia/decisiones.md
>
> Las decisiones D1–D14 e I1–I23 son INTENCIONALES (corrigen prácticas inseguras pedidas por un PO no técnico; por ejemplo, el front no envía X-Jwt-Secret y la auditoría la asigna el servidor). No las reportes como bugs, pero si crees que alguna está mal razonada o mal implementada, puedes cuestionarla con argumentos.
>
> Alcance: web/ completo (app/, components/, lib/, next.config.ts, package.json).
>
> Revisa al menos:
> 1. Cumplimiento funcional de HU-02, HU-03, HU-04 y del extra HU-E3 frente al PDF. Para cada criterio de aceptación, indica si se cumple y dónde (listado con las columnas pedidas, detalle, validaciones con mensaje por campo, aviso de UPC duplicado, selects dependientes, confirmación al eliminar, confirmación al guardar, login, logout, token en localStorage, UI por rol, manejo de 401 y 403).
> 2. Seguridad: manejo del token, XSS, datos sensibles en el cliente, rutas protegidas (¿solo UX o también hay control en la API?), variables NEXT_PUBLIC_.
> 3. Correctitud: estados de carga y error, condiciones de carrera en los efectos, limpieza de efectos, hidratación (SSR frente a localStorage), qué pasa con un token expirado y con la API caída, doble envío del formulario.
> 4. Arquitectura y calidad: separación de componentes, hooks y lib; duplicación; tipado; uso correcto del App Router (client y server components); código muerto.
> 5. UX y accesibilidad: labels, aria, foco en el diálogo de confirmación, navegación con teclado, mensajes claros en español, diseño responsive.
> 6. Configuración: next.config.ts (flags experimentales), el .env compartido, build de producción.
>
> Puedes EJECUTAR comandos de verificación que no modifiquen el código: npm run lint (sin --fix), npm run build, npm run dev, y si quieres probar en el navegador, también la API (cd api && npm run start:dev, con la BD levantada). No modifiques datos de la BD salvo creando y borrando un producto de prueba, y deja la BD como estaba.
>
> Entregable: crea SOLO estos dos archivos:
> - ia/prompts/06-auditoria-frontend.md: este prompt, textual.
> - ia/auditorias/frontend.md, con:
>   - Resumen ejecutivo (5 líneas) y una calificación del 1 al 10 por área.
>   - Tabla de hallazgos: ID (F-01…) | Severidad (Crítica / Alta / Media / Baja / Nit) | Área | Archivo:línea | Problema | Impacto | Propuesta concreta | Esfuerzo estimado (min) | ¿Aplicar antes de la entrega? (sí / no, con motivo).
>   - Lista de lo que está bien hecho (para defenderlo).
>   - 5 preguntas difíciles que un entrevistador podría hacer sobre este front, con la respuesta sugerida.
> Ordena los hallazgos por severidad. Sé concreto: cita el código y no rellenes con hallazgos genéricos.

## Lo que hizo la IA (extracto)

| # | Paso | Resultado verificado |
|---|---|---|
| 1 | Lectura del contexto | AGENTS.md, `web/AGENTS.md`, el PDF (HU-02, HU-03, HU-04 y HU-E3), el análisis inicial, `decisiones.md` y la última entrada de la bitácora. Después, todo `web/` (app, components, lib y configuración) |
| 2 | Lint, tipos y build | `npx eslint .` sin errores ni advertencias, `tsc --noEmit` limpio y `npm run build` OK (7 rutas; `/products/[id]` y `/products/[id]/edit` dinámicas) |
| 3 | Bundle del cliente | Se buscaron en `.next/static` los valores del `.env` compartido: ni el `JWT_SECRET` ni la contraseña de la BD aparecen. Solo está la URL de la API (`NEXT_PUBLIC_API_URL`) y no hay ninguna referencia a `X-Jwt-Secret` |
| 4 | Cabeceras HTTP del front | `curl -I` contra `next start`: ninguna cabecera de seguridad y `X-Powered-By: Next.js` (F-01) |
| 5 | Pruebas en Chrome (`next start` + `node dist/main`) | Token caducado guardado, alta de un producto de prueba, validaciones, UPC duplicado, diálogo de borrado con el teclado, ancho de móvil, borrado de un producto que ya no existe y API caída |
| 6 | Hallazgos principales | Ver la lista de abajo |
| 7 | Decisiones cuestionadas | Ver la lista de abajo. Se plantean con argumentos, no como bugs |
| 8 | Sospecha descartada tras comprobarla | Que Next 16 conservara el estado del formulario entre navegaciones (Activity) y que, después de crear un producto, "Nuevo producto" abriera el formulario anterior con el botón en "Guardando…". Se comprobó: vuelve limpio |

**Hallazgos principales (paso 6):**
- **F-01 (Media):** el front no envía cabeceras de seguridad (CSP, `frame-ancestors`, `nosniff`). Con el token en localStorage (D13), son la defensa que falta.
- **F-02 (Media):** el diálogo de borrado no atrapa el foco ni lo devuelve al cerrarse. Comprobado con el teclado: con 3 Tab el foco sale del diálogo.
- **F-03 (Baja):** con un token caducado guardado, se va al login sin el aviso de "sesión expirada" y el token se queda en localStorage.
- **F-04 (Baja):** si se borra un producto que ya no existe (404), el mensaje es correcto pero la fila sigue en el listado.
- **F-05 (Baja):** a 390 px de ancho, la cabecera del listado desborda 16 px.

**Decisiones cuestionadas (paso 7):**
- **D13 + I18:** aceptar el token en localStorage es razonable, pero el argumento "React escapa el contenido" necesita una CSP que lo respalde (F-01).
- **D10:** el formulario vuelve a descargar los 108 productos cada vez que se abre, aunque el listado ya los tenía. Es aceptable por el tamaño, pero conviene saber explicarlo.

### Qué ajustó la IA respecto al pedido, y por qué

- **Lint:** en `web/`, `npm run lint` es `eslint` sin `--fix`, así que no modifica archivos. Se ejecutó el equivalente `npx eslint .` y, además, `tsc --noEmit`.
- **Servidores:** no había ninguna API ni ningún front escuchando. Para no regenerar `api/dist` mientras la otra sesión trabaja, se usó el `node dist/main` ya compilado en lugar de `npm run start:dev`. El front se probó con `next start` (el build de producción), que es lo que pide revisar el punto 6. Los dos servidores se detuvieron al terminar.
- **Navegador:** el primer Chrome conectado no podía abrir `localhost:3001` (estaba en otro equipo). Por decisión del candidato se usó el segundo. Como la ventana estaba maximizada y no se pudo redimensionar, el ancho de 390 px se simuló limitando el `body` y midiendo con JavaScript.
- **Datos:** se creó un producto de prueba (UPC `999000000777`) desde el formulario y se borró por la API para probar después el 404 desde la fila que seguía en pantalla. La BD volvió a 108 productos. La secuencia de ids avanzó (el producto de prueba fue el id 131), y eso no se puede revertir sin tocar la BD. Al terminar se borró la sesión del localStorage del navegador.
- **Archivos:** solo se crearon los dos pedidos. `npm run build` regeneró `web/.next/`, que está en `.gitignore`. `ia/README.md` no se actualizó con el nuevo prompt porque el pedido limitaba los cambios a estos dos archivos.

### Estado final

Informe en [`../auditorias/frontend.md`](../auditorias/frontend.md) con:
- las notas por área, de 6,5 a 9;
- el cumplimiento HU por HU;
- los 16 hallazgos ordenados por severidad;
- lo que está bien hecho;
- 5 preguntas para la defensa;
- un plan de correcciones de unos 75 min.

`git status` solo muestra los archivos nuevos. Queda pendiente que el candidato decida qué hallazgos aplicar.
