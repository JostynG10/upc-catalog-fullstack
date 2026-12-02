# 07 — Triaje y aplicación de los hallazgos de las auditorías

- **Herramienta:** Claude Code (CLI) con Claude Opus 5.5, en el repositorio.
- **Fecha:** 2026-12-01, desde las 18:43 hora Colombia.
- **Contexto:** el candidato revisó los reportes [`../auditorias/backend.md`](../auditorias/backend.md) y [`../auditorias/frontend.md`](../auditorias/frontend.md) (prompts 05 y 06) y decidió qué aplicar, en qué orden y qué dejar como mejora futura. Además añadió un hallazgo propio (UX-01) encontrado al probar la app.
- **Resultado:** ver la sección "Resolución" de cada reporte, el resumen del triaje en [`../decisiones.md`](../decisiones.md) y la bitácora.

## Prompt (textual)

> Las auditorías terminaron: ia/auditorias/backend.md e ia/auditorias/frontend.md. Ya las revisé y tomé decisiones. Haz lo siguiente:
>
> 1. Haz commit de los reportes y sus prompts (ia/auditorias/*, ia/prompts/05-auditoria-backend.md, ia/prompts/06-auditoria-frontend.md): docs(ia): auditorías de backend y front.
>
> 2. Aplica los hallazgos en este orden, con UN commit por hallazgo que incluya el ID en el mensaje (por ejemplo, fix(load): identidad de la recarga por line_number (B-01)). Después de cada uno ejecuta build, tests y lint del proyecto afectado; si algo falla, corrígelo antes de seguir.
>
>    Prioridad 1 (obligatorio):
>    - B-01: la recarga usa line_number (raw_productos) como identidad. Si la línea ya estaba cargada, no se vuelve a crear el producto (respeta UPC editados y productos borrados). Añade un e2e: cargar, editar el UPC por la API, recargar → siguen 108 y no hay duplicado. Actualiza I9.
>    - B-02: el filtro respeta los 4xx de http-errors (413 Payload Too Large y otros) + test del filtro.
>    - B-04: validar el :id original (rechazar 1e2, 0x10, 1.0, espacios) + test.
>    - B-05: PUT reemplaza: una upcDescription omitida queda en null + test.
>    - F-03: un token caducado o mal formado en localStorage se borra y el login muestra "tu sesión expiró".
>    - F-04: un 404 al eliminar quita la fila del listado (indicando que ya había sido eliminado).
>
>    Prioridad 2 (rápidos):
>    - B-10 (solo desactivar x-powered-by), B-12 (lint sin --fix y lint:fix aparte), B-13 (api/README.md remite al README raíz), B-14 (mensaje fijo o id validado en GET /products/:id/delete), B-09 (solo una aclaración en el README sobre qué significan los conteos del resumen en una recarga).
>    - F-05, F-08, F-14.
>    - UX-01 (hallazgo propio del candidato, probando la app): en el listado de productos, el scroll ocupa toda la página, así que al bajar desaparecen el header de la app, la barra de búsqueda con el botón "Nuevo producto" y el encabezado de la tabla. Lo correcto es que solo se desplacen las filas de la tabla:
>      • El shell protegido ocupa exactamente el alto de la ventana (h-dvh, flex en columna). El header de la app queda fijo arriba y el <main> toma el espacio restante (flex-1 min-h-0).
>      • En el listado, el título, la búsqueda y el botón quedan fijos. El contenedor de la tabla ocupa el resto (flex-1 min-h-0 overflow-auto) y el <thead> es sticky (sticky top-0, con fondo y z-index para que las filas no se vean por detrás).
>      • Las demás pantallas (detalle, nuevo, editar), cuyo contenido puede ser más alto que la ventana, deben seguir desplazándose normalmente dentro del <main> (overflow-y-auto). Comprueba que no queden cortadas.
>      • Mantén el scroll horizontal de la tabla en pantallas angostas y que sea compatible con F-05 (cabecera responsive en 390 px).
>      • Verifica en el navegador con admin y manager, en escritorio y en 390 px: el header de la app, la búsqueda y el encabezado de la tabla siempre visibles al desplazarte, y sin doble barra de scroll.
>      • Registra en ia/decisiones.md que el hallazgo lo hizo el candidato (origen: "revisión manual del candidato").
>      Commit: fix(web): scroll solo en las filas del listado con encabezados fijos (UX-01)
>
>    Prioridad 3 (valor alto; si a las 21:30 hora Colombia no está terminado, para y documenta lo que falte como pendiente):
>    - B-07: solo jwt-auth.guard.spec.ts (expirado, firmado con otro secreto, alg none, Bearer mal formado, ruta @Public).
>    - B-03: @nestjs/throttler SOLO en POST /auth/login (10 intentos por minuto) → 429 con el formato de error de la API + test. Comprueba que los e2e no se rompen por el límite.
>    - F-01: cabeceras de seguridad y poweredByHeader: false. OJO: comprueba con curl -I y en el navegador que `next dev` (incluida la recarga en caliente) y `next start` siguen funcionando. Si connect-src rompe algo, quítala y documéntalo.
>    - F-07: FormField con useId, aria-describedby, aria-required y foco en el primer campo inválido.
>    - F-02: diálogo con foco atrapado y devolución del foco (<dialog> nativo con showModal o la alternativa). Revisa visualmente que se vea igual.
>
>    NO aplicar (documentar como mejoras futuras con su motivo): B-06, B-08, B-11, B-15 a B-20, F-06, F-09 a F-13, F-15, F-16.
>
>    Si no estás de acuerdo con alguna de estas decisiones o ves un riesgo que no vi, dímelo ANTES de aplicarla.
>
> 3. Al terminar, añade una sección "Resolución" a cada reporte (ID | Estado: aplicado / no aplicado / pendiente | Commit | Nota) y registra en ia/decisiones.md un resumen del triaje: qué se aplicó, qué se descartó y por qué (origen: "auditoría"). Actualiza el README si cambió algo visible (throttling, cabeceras, códigos de error 413/429 en la tabla de códigos y en la guía de pruebas).
>
> 4. Guarda este prompt textual en ia/prompts/07-triaje-auditorias.md, actualiza ia/bitacora.md y haz commit: docs(ia): resolución del triaje de las auditorías.
>
> 5. A las 22:30 hora Colombia se congela el código, aunque queden hallazgos pendientes.

## Respuesta previa de la IA (riesgos señalados antes de aplicar)

La IA no estuvo en desacuerdo con ninguna decisión del triaje, pero señaló tres riesgos operativos y cómo los mitigaría:

1. **El e2e de B-01 escribe en la BD de desarrollo** (la del `.env`): el UPC editado se restaura al terminar el test, también si falla.
2. **B-03 y los e2e:** el test del 429 necesita 11 logins. Va en un archivo e2e aparte con su propia instancia de la app (el contador del throttler está en memoria por instancia), para que los demás e2e no reciban 429. La guía del README y la colección de Postman hacen 2 logins cada una, por debajo del límite.
3. **F-01 y `connect-src`:** puede bloquear el websocket de la recarga en caliente de `next dev`; se verifica con `curl -I` y en el navegador antes del commit.

## Lo que hizo la IA (extracto)

- **Paso 1:** commit `1cad230 docs(ia): auditorías de backend y front`.
- **Paso 2:** 21 hallazgos + UX-01 aplicados en el orden indicado, **un commit por hallazgo** con su ID. Después de cada uno: lint, `tsc --noEmit`, build y tests (API) o lint, tipos, build y verificación en Chrome (web). Todo terminó a las 19:15, antes del corte de las 21:30 de la prioridad 3, así que **no quedó nada pendiente**.
- **Verificaciones destacadas:**
  - **B-01:** el e2e de doble carga se ejecutó también con el código anterior y **falló** (creó el duplicado), así que se comprobó que detecta el fallo; después se limpió la BD.
  - **B-03:** curl con 10 × 401 → 429 y `Retry-After: 60`; la colección de Postman y los demás e2e siguen pasando.
  - **F-01:** `curl -I` en `next start` y `next dev`; recarga en caliente comprobada (el texto cambia sin recargar la página); un fetch a otro dominio y la app en un iframe quedan bloqueados.
  - **F-02:** comparación de medidas y capturas antes y después; Tab real (4 ×) sin salir del diálogo; Escape devuelve el foco.
  - **UX-01:** admin y manager, en escritorio y a 390 px, midiendo posiciones (header, búsqueda y `<thead>` fijos; un solo contenedor con scroll).
- **Problemas encontrados y resueltos por el camino:**
  - `nest build` emite aunque haya errores de tipos (`string | string[]` de Express 5 en B-04): desde entonces se añadió `tsc --noEmit` a cada verificación.
  - B-10 con `NestExpressApplication<App>` rompía los tipos del e2e → se usó una aserción explícita a `Express`.
  - Al medir el contraste de F-14, el primer cálculo leyó un color `lab()` como RGB (dio 18:1, incorrecto). Se repitió convirtiendo con canvas: 4,76:1.
- **Riesgo señalado sin cambiar la decisión (I33):** `connect-src` bloquea en `next dev` la extensión Console Ninja del editor; se mantuvo porque no afecta a la app ni al HMR, y queda pendiente de que el candidato lo confirme.
- **Paso 3:** sección "Resolución" en los dos reportes; I31 (UX-01), I32 (resumen del triaje) e I33 en `decisiones.md`; README con 413/429 (tabla de códigos, guía pasos 18–19 ejecutados de verdad), el límite de login, las cabeceras, lo nuevo del front y los conteos de pruebas.
