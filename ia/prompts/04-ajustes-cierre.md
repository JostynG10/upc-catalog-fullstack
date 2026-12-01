# 04 — Ajustes de cierre tras la revisión externa

- **Herramienta:** Claude Code (CLI) con Claude Opus 5.5, en el repositorio.
- **Fecha:** 2026-12-01, tarde (hora Colombia), después de cerrar F6.
- **Contexto:** el candidato revisó la entrega con Claude en claude.ai (revisión externa) y pidió estos ajustes. Cambia D5 de la opción B a la A, confirma D7 y prepara la documentación para que el evaluador pruebe con el README y no con el PDF.
- **Resultado:** decisiones I24–I29 en [`../decisiones.md`](../decisiones.md) y la entrada correspondiente en [`../bitacora.md`](../bitacora.md).

## Prompt (textual)

> Antes de seguir, haz estos ajustes de cierre. Verifica cada uno (build, tests, lint y, si aplica, curl) y registra el resultado.
>
> Principio que guía estos cambios: las historias las escribió un PO no técnico. Mi responsabilidad es entregar lo que el negocio necesita siguiendo los estándares de seguridad y las buenas prácticas, sin mantener compatibilidad con los puntos inseguros del enunciado, y documentar cada diferencia para que el evaluador pruebe con la documentación y no con el PDF.
>
> 1. Login (cambio de D5: de la opción B a la opción A).
>    - `POST /auth/login` con body es la ÚNICA forma de autenticarse.
>    - `GET /auth/login` deja de autenticar: responde 405 con el header `Allow: POST` y el mensaje "Enviar credenciales en la URL no está permitido. Use POST /auth/login con body JSON". NO lee ni valida los parámetros. Mismo patrón que GET /products/:id/delete (D8).
>    - Quita los headers `Deprecation` y `Link`, y retíralos de `exposedHeaders` en CORS si ya no se usan.
>    - Actualiza los tests unitarios y e2e (el GET → 405 y no devuelve token).
>    - En ia/decisiones.md, cambia D5 a "Modificada": primero se eligió la opción B (el GET como compatibilidad deprecated) y después el candidato la cambió a la A, porque las credenciales nunca deben viajar en la URL (logs, historial, proxies) y se prioriza la seguridad sobre la compatibilidad con un contrato erróneo.
>    - En ia/planes/00-analisis-inicial.md, NO reescribas el historial: añade una nota bajo D5 que diga "Actualizado: se cambió a la opción A, ver decisiones.md".
>
> 2. Token solo en Authorization (D7, se mantiene). La API acepta el token SOLO en `Authorization: Bearer`; el campo `token` del body no se acepta como credencial, ni como respaldo.
>    - Comprueba: token solo en el body → 401; con Bearer → OK; el campo `token` del body se descarta sin provocar 400.
>    - En ia/decisiones.md, añade: "Se evaluó aceptar el token del body como respaldo deprecated. Descartado por el candidato: RFC 6750, sin token en los logs de los bodies, una sola vía de autenticación".
>
> 3. Guía de pruebas para el evaluador. En el README, añade una sección destacada cerca del inicio, "Cómo probar la API (diferencias con el PDF)", que diga que la API sigue estándares de seguridad y por eso difiere del enunciado en algunos puntos.
>    a. Una tabla "El PDF indica → Cómo se hace en esta API → Por qué", que cubra:
>       - Login: solo POST con body; el GET responde 405.
>       - X-Jwt-Secret: no hace falta; se ignora.
>       - Token: siempre Bearer, también en POST/PUT/DELETE.
>       - Eliminar: DELETE /products/:id; el GET responde 405.
>       - Auditoría: la asigna el servidor; si se envía, se ignora.
>       - El token expira.
>       - Contraseñas con hash.
>       - Errores sin detalle técnico, con errorId.
>    b. Una secuencia de prueba paso a paso con curl:
>       - login como admin;
>       - listar;
>       - ver el detalle;
>       - crear (incluye un 400 por campo faltante, un 400 por subcategoría de otra categoría y un 409 por UPC duplicado);
>       - editar con PUT y con PATCH;
>       - eliminar con DELETE;
>       - un 404 con un id inexistente;
>       - login como manager → GET OK, y POST/PUT/DELETE → 403;
>       - sin token → 401;
>       - token solo en el body → 401;
>       - GET /auth/login → 405;
>       - GET /products/:id/delete → 405;
>       - /health.
>       Ejecuta TODOS los comandos de verdad contra la API local y pega las respuestas reales (resumidas) como salida esperada.
>    c. Una colección de Postman en docs/postman_collection.json con las mismas peticiones, la variable {{baseUrl}} y un script en el login que guarde {{token}} automáticamente. Referénciala en el README. Comprueba que el JSON es válido.
>    d. Actualiza en el README la tabla de endpoints, el ejemplo de login (quita el GET) y la tabla de "Supuestos y decisiones" (D5).
>
> 4. JWT_SECRET: en el .env versionado, reemplaza `cambia-este-secreto` por un valor aleatorio de al menos 64 caracteres hex (genéralo con node:crypto, no lo inventes). Actualiza la tabla de variables del README y confirma que los tests unitarios y e2e siguen pasando.
>
> 5. web/next.config.ts: evalúa si `cacheComponents: true` y `partialPrefetching: true` son necesarios en esta app, que es casi toda client-side. Si no aportan nada, quítalos y confirma que `npm run build` y `npm run lint` siguen pasando. Si los mantienes, explícame por qué con un argumento que yo pueda defender en la entrevista.
>
> 6. Busca en todo el repo (README, AGENTS.md, ia/README.md, comentarios del código) las referencias al GET de login deprecated o a la "opción B" y actualízalas. No toques ia/prompts/00-chat-analisis.md (lo edito yo) ni los prompts ya guardados (son históricos).
> 7. Añade una fila en ia/decisiones.md por cada cambio (origen: "revisión externa con Claude en claude.ai").
> 8. Guarda este prompt textual en ia/prompts/04-ajustes-cierre.md.
> 9. Actualiza ia/bitacora.md y haz commits separados por cambio, por ejemplo:
>    - feat(auth)!: login solo por POST; GET /auth/login responde 405
>    - docs: guía de pruebas de la API y diferencias con el enunciado
>    - docs: colección de Postman para evaluar la API
>    - chore(env): JWT_SECRET aleatorio de 64 bytes
>    - chore(web): quitar flags experimentales sin uso
>    - docs(ia): registrar el cambio de D5 y la decisión sobre D7
