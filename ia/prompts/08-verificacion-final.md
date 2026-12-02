# 08 — Verificación final y cierre

- **Herramienta:** Claude Code (CLI) con Claude Opus 5.5, en el repositorio.
- **Fecha:** 2026-12-01, desde las 19:48 hora Colombia.
- **Contexto:** verificación final antes de la entrega, desde un `git clone` de GitHub y siguiendo el README como lo haría el evaluador. Sin cambios de código (si algo falla, se avisa antes de corregir). Incluye la documentación de los riesgos aceptados y de las recomendaciones para producción.

## Prompt (textual)

> Verificación final antes de la entrega. No se hacen más cambios de código: si algo falla, avísame antes de corregirlo.
>
> 1. Haz un `git clone` del repo desde GitHub en una carpeta temporal y sigue el README AL PIE DE LA LETRA, como lo haría el evaluador: `docker compose down -v`, levantar la BD, `npm install`, migraciones, seed (que muestre el resumen 5/17/108/11/1/120), API y front. Anota cualquier paso del README que sea confuso o que falte.
> 2. En el clon, ejecuta en api/ y web/: npm run lint, npx tsc --noEmit, npm run build, npm test y npm run test:e2e. Anota los totales.
> 3. Ejecuta la secuencia de la guía de pruebas del README (sin el paso 19 o dejándolo al final) y comprueba que las respuestas coinciden con las documentadas. Valida que docs/postman_collection.json es JSON válido y que sus peticiones coinciden con la guía.
> 4. Prueba en el navegador:
>    - admin: login, listado con scroll solo en las filas (UX-01), búsqueda, crear, editar, eliminar con el diálogo y logout;
>    - manager: solo ver; sin botones de escritura y aviso al entrar por URL a /products/new.
> 5. Al terminar, deja la BD como la deja el README: `docker compose down -v`, levantar, migrar y seed, para que quede limpia (los e2e modifican datos).
> 6. Revisa la coherencia de ia/:
>    - README con todas las sesiones y prompts del 00 al 08;
>    - las auditorías con su "Resolución";
>    - bitácora y decisiones al día;
>    - sin referencias obsoletas al GET de login deprecated ni a la opción B (salvo en el historial).
>    En ia/README.md, punto 6, aclara que las auditorías se hicieron en sesiones NUEVAS e INDEPENDIENTES, sin el contexto de la implementación (ver la cabecera de ia/prompts/05 y 06).
> 6b. Documentación de riesgos aceptados y producción (solo documentación, sin código):
>    - Actualiza D13 en ia/decisiones.md y en la tabla "Supuestos y decisiones" del README: el token sigue en localStorage porque es un criterio explícito (HU-03 #4) y su riesgo depende de un XSS que está mitigado con React (sin HTML crudo), la CSP (connect-src impide enviar datos a dominios ajenos; frame-ancestors 'none'), la expiración de 8 h y el borrado del token caducado (F-03). Registra que el candidato evaluó un modelo híbrido con cookie httpOnly + SameSite=Strict (la API sigue aceptando Bearer para Postman y tests) y lo descartó para esta entrega porque contradice un criterio explícito, toca el núcleo de la autenticación a pocas horas del cierre y una cookie httpOnly no evita que un XSS actúe en nombre del usuario. Además, con el front y la API en dominios distintos, exigiría SameSite=None y protección CSRF (origen: "revisión externa con Claude en claude.ai").
>    - Añade al README una sección "Limitaciones conocidas y qué se haría en producción", breve y en una tabla (Tema | Hoy | En producción | Referencia), que consolide:
>      - sesión (cookie httpOnly + SameSite y CSRF si los dominios son distintos; D13);
>      - revocación de tokens (tokens de acceso cortos + refresh token revocable o token_version; B-06);
>      - límite de login (hoy en memoria por instancia → Redis o WAF con varias réplicas; B-03);
>      - cabeceras de la API (helmet; B-10);
>      - CSP con script-src y nonces (F-01);
>      - secretos (.env versionado por requisito → gestor de secretos con rotación; las credenciales semilla son públicas: cambiarlas);
>      - Docker (multi-stage, USER node; B-11);
>      - pruebas (BD de test aparte; B-07);
>      - timeouts del cliente HTTP (F-06);
>      - usuarios sin distinguir mayúsculas (B-08).
>      Enlaza desde ahí a los reportes de auditoría para el resto de mejoras futuras.
>    - Commit: docs: limitaciones conocidas y recomendaciones para producción
> 7. Guarda este prompt en ia/prompts/08-verificacion-final.md, actualiza la bitácora con la verificación y los totales, y haz un último commit: docs(ia): verificación final y cierre.
> 8. Dame:
>    (a) el resultado de la verificación;
>    (b) un texto breve y formal para responder al correo de entrega, con el enlace al repo (https://github.com/JostynG10/upc-catalog-fullstack), que diga que el README incluye una guía para probar la API (que difiere del PDF por estándares de seguridad, con la justificación de cada diferencia), las credenciales de prueba y la colección de Postman, y que la carpeta ia/ documenta el uso de IA.

## Resultado de la verificación (extracto)

Clon de GitHub en `bf82754` (igual que el local), siguiendo el README al pie de la letra.

| Paso | Resultado |
|---|---|
| 1. `docker compose down -v` → BD → `npm install` → `db:migrate` → `seed` → API → front | Todo OK. BD healthy; migración `init` aplicada; seed: `categorías=5, subcategorías=17, productos=108, rechazados=11, duplicados=1, filas_origen=120` con el motivo de cada línea; API (`start:dev`) y front (`dev`) responden 200. |
| 2. api: lint, `tsc --noEmit`, build, test, test:e2e | 0 problemas · OK · OK · **73/73** (10 suites) · **13/13** (2 suites) |
| 2. web: lint, `tsc --noEmit`, build | 0 problemas · ver la observación 1 · OK (incluye su propia comprobación de tipos). `npm test` y `test:e2e` no aplican: `web/` no tiene pruebas automatizadas. |
| 3. Guía del README (bloque extraído del README y ejecutado tal cual, con el paso 19 al final) | Los 19 pasos responden lo documentado. Las 3 diferencias del comparador automático no son fallos (ver la observación 2). |
| 3. `docs/postman_collection.json` | JSON válido (v2.1, 21 peticiones, `{{baseUrl}}`, el login guarda `{{token}}`); 21/21 comprobaciones contra la API del clon. Coincide con los pasos 1–17 de la guía (ver la observación 3). |
| 4. Navegador, admin | Login, listado con scroll solo en las filas (UX-01: un contenedor con scroll, header/búsqueda/`<thead>` fijos), búsqueda ("leche" → 11), crear (aviso, 109), editar (fecha de modificación actualizada), eliminar con el diálogo (Escape cancela y devuelve el foco; Tab + Enter confirma; 108) y logout (`/products` → `/login`). |
| 4. Navegador, manager | 108 filas con solo "Ver"; detalle sin acciones visibles; `/products/new` → aviso de permisos. |
| 5. BD como la deja el README | `down -v` → BD → migración → seed: 108 productos (ids 1–108), 120 filas en `raw_productos`, 2 usuarios. |

**Observaciones (sin cambios de código, a la espera de la decisión del candidato):**
1. En un clon recién creado, `npx tsc --noEmit` en `web/` falla (`Cannot find name 'LayoutProps'`) porque Next genera esos tipos en `.next/types` con `dev`, `build` o `next typegen`. Después de `npm run build` pasa. No afecta al evaluador (el README no pide `tsc`). Posible mejora: un script `"typecheck": "next typegen && tsc --noEmit"`.
2. Guía del README: el paso 11 documenta "id 122" y el id cambia en cada ejecución (el README solo avisa de `errorId` y `timestamp`); el paso 6 imprime la respuesta por stderr (`tee /dev/stderr`), y en el paso 12 el cuerpo del 403 es un comentario explicativo (los comandos usan `-o /dev/null`). Posible mejora de redacción: "los ids de los productos creados también cambian".
3. La colección de Postman no incluye los pasos 18 (413) y 19 (429), que se añadieron a la guía después (en el triaje).
4. Para el manager, el `<dialog>` de confirmación (F-02) está en el DOM aunque cerrado (`display: none`, oculto también para el árbol de accesibilidad): no es visible ni alcanzable. Podría no renderizarse para el manager (cambio de código).
5. Las capturas de pantalla de Chrome volvieron a fallar (ventana en segundo plano); la verificación del navegador se hizo con interacciones reales y midiendo el DOM.

### Decisiones del candidato sobre las observaciones

**Prompt (textual):**

> Revisé tus 4 observaciones. Decisiones:
> 1. Sí: añade a web/package.json el script "typecheck": "next typegen && tsc --noEmit" (y el equivalente "typecheck": "tsc --noEmit" en api/ si no existe, por coherencia). Menciónalo en la sección de pruebas del README. Verifica que funciona en un clon limpio, sin hacer build antes.
> 2. Sí: en la nota de la guía, aclara que los ids de los productos creados cambian en cada ejecución (el "122" es un ejemplo).
> 3. Sí: añade a docs/postman_collection.json los pasos 18 (413) y 19 (429), con el 429 al final y una descripción que advierta que bloquea el login durante 60 s. Valida que el JSON sigue siendo válido y que el orden coincide con la guía.
> 4. No: el <dialog> cerrado en el DOM para el manager no tiene impacto (es invisible e inalcanzable, y la autorización real la aplica la API con 403). No se cambia código. Regístralo en la bitácora como observación revisada y descartada.
>
> Después: un commit por punto (chore(web): script typecheck reproducible en un clon limpio, docs: aclarar que los ids de la guía son de ejemplo, docs: pasos 413 y 429 en la colección de Postman). Añade esta conversación a ia/prompts/08-verificacion-final.md (en la sección de observaciones de la verificación), actualiza la bitácora y vuelve a darme el texto para el correo de entrega si cambió algo.

**Lo que hizo la IA:**

| # | Decisión | Resultado | Commit |
|---|---|---|---|
| 1 | Aplicar | `typecheck` en web (`next typegen && tsc --noEmit`) y en api (`tsc --noEmit`), mencionados en la sección de pruebas del README. Verificado en un clon limpio **sin build previo** (`.next` y `dist` no existían): los dos dan exit 0; con un error de tipos introducido a propósito, los dos fallan (exit 2). | `9dfb221` |
| 2 | Aplicar | La nota de la guía aclara que el `errorId`, el `timestamp` y los ids de los productos creados cambian en cada ejecución; el `122` es un ejemplo y los comandos usan el id real de `$ID`. | `fe1ffdc` |
| 3 | Aplicar | Pasos 18 (413; cuerpo de ~200 KB generado por un pre-request script, el archivo pesa 28 KB) y 19 (429 al final; el pre-request hace 10 logins fallidos y la petición espera 429 con `Retry-After`), con la advertencia de 60 s en la petición y en la colección. JSON válido (v2.1, 23 peticiones), orden 1–19 igual que la guía, pasos 1–17 sin cambios y ejecución completa contra la API: todas las comprobaciones pasan. README actualizado (orden y límite). | `4946645` |
| 4 | Descartar | Sin cambios de código; registrada en la bitácora como observación revisada y descartada. | — |

**Documentación (6 y 6b):** ia/README con todas las sesiones y prompts del 00 al 08 y la independencia de las auditorías; D13 actualizada e I34 (modelo híbrido con cookie descartado); README con la sección 10 "Limitaciones conocidas y qué se haría en producción". Commits: `0638460 docs: limitaciones conocidas y recomendaciones para producción` y `docs(ia): verificación final y cierre`.
