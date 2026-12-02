# 00 — Chat de análisis previo (claude.ai)

- **Herramienta:** Claude (modelo Claude Opus 5.5) en claude.ai, con acceso de lectura a la carpeta del paquete de la prueba.
- **Fecha:** 2026-12-01, de 11:19 a 11:50 hora Colombia (análisis); la misma sesión se usó después, hasta las 20:30, para consultas puntuales, revisiones del repo de solo lectura y la decisión sobre el almacenamiento del token.
- **Objetivo:** analizar el enunciado y los datos **antes** de escribir código, detectar las trampas y preparar el arranque de la sesión de implementación.
- **Resultado:** `ia/planes/00-analisis-inicial.md` y el prompt de arranque `ia/prompts/01-arranque.md`.

> Los prompts del candidato están **textuales**. Las respuestas de la IA aparecen como **extractos resumidos**.
> Se omiten algunos mensajes de logística que no tienen decisiones relevantes.

---

## Prompt 1 — Análisis del paquete

> Tengo una prueba técnica para una oferta laboral. Este es el correo que me enviaron:
>
> "Buenos dias,: Gracias por continuar en el proceso. A continuación encontrarás las indicaciones para tu prueba técnica. Léelas completas antes de empezar.
>
> 📅 Horario – [1 de noviembre de 2026] Hora de envío: 9:24 am, hora El Salvador. Hora de entrega: 10:00 pm hora El Salvador es el límite para enviar la prueba. Los commits posteriores no se consideran.
>
> Enlace de descarga https://drive.google.com/file/d/18XuCQiqhKHYeAKz9B8I9ZwcOyfTwIt6a/view
>
> Ten en cuenta que las historias de usuario están redactadas por un Product Owner (perfil no técnico).
>
> El paquete incluye el PDF con las instrucciones completas, data/productos.csv, docker-compose.yml, .env.example y README.md.
>
> Requisitos obligatorios. Sin excepciones.
> 1. Stack obligatorio y no negociable — Backend: Node.js con NestJS; Frontend: ReactJS con Next.js; Base de datos: PostgreSQL, usando el docker-compose.yml entregado; Repositorio de código con acceso público. Deberás subir tu código y el resultado de la prueba a ese repositorio.
> 2. Carpeta ia/ en la raíz del repositorio. Es obligatoria. Debe contener: las herramientas que usaste (Claude, Copilot, ChatGPT, Cursor, etc.); los prompts utilizados, los planes generados y extractos relevantes de las conversaciones; qué aceptaste, qué modificaste y qué descartaste de lo que generó la IA, y por qué. Si no usaste IA, ia/README.md debe decirlo explícitamente. (ia/ README.md prompts/ planes/). El uso de IA está permitido, incluidas las herramientas agénticas. Lo que evaluamos es tu criterio: cómo planificaste, cómo revisaste lo generado y qué decidiste.
> 3. Historial de commits incremental. No se acepta un único commit con todo el código. Haz commits a medida que avanzas. Cada commit debe tener un mensaje claro. Te sugerimos Conventional Commits [...]. Solo se consideran los commits hechos hasta las 10:00 p. m. hora el salvador
>
> Entrega: Envía el enlace a tu repositorio público (GitHub, GitLab o Bitbucket) respondiendo a este correo antes de las 10:00 p. m. hora El Salvador. El repositorio debe ser accesible sin invitación. Incluye un README.md con los pasos para levantar el proyecto, ejecutar la carga inicial y las credenciales de prueba. Quedamos atentos a la realización de su prueba técnica, la cual defenderá en los proximos dias, pendiente de programar fecha. Éxitos."
>
> La carpeta .zip la descargue y es la carpeta que tengo agregada a esta sesion. Revisalo y dime que debemos hacer primero segun todos los requerimientos que nos pide el correo y la prueba

### Qué hizo la IA

- Leyó el PDF, el CSV, el `docker-compose.yml`, el `.env.example` y el README.
- Ejecutó un script en Python que analizó las 120 filas del CSV: Ids y UPC duplicados, UPC que no tienen 12 dígitos, campos vacíos, categorías y subcategorías que no corresponden, y fechas inválidas.

### Extracto de la respuesta

- **Plazo:** el correo dice "1 de noviembre", pero el PDF es del 26 de noviembre, así que la fecha real es el 1 de diciembre. 10:00 p. m. en El Salvador son las 11:00 p. m. en Colombia; quedaban unas 11 h 40 min.
- **Hallazgo central:** la prueba trae trampas a propósito. Las historias del PO piden prácticas inseguras o incorrectas, y el CSV tiene datos sucios sembrados.
- **Trampas en las historias:**
  - UPC guardado como número (se pierden los ceros a la izquierda; las filas 102 y 103 colisionan).
  - Contraseñas legibles en la BD.
  - `X-Jwt-Secret` enviado desde el front.
  - Token que no expira.
  - Login por GET con la contraseña en la URL.
  - Un 401 que revela si el usuario existe.
  - Token en el body.
  - DELETE implementado por GET.
  - Errores que exponen el detalle técnico.
  - Validación de UPC duplicado descargando todo el listado.
  - Campos de auditoría enviados por el cliente.
  - CORS abierto a cualquier origen.
- **Trampas en el CSV:**
  - Duplicados exactos.
  - Ids repetidos.
  - UPC repetidos entre productos distintos.
  - UPC de 11 dígitos, en notación científica y con la letra O.
  - Espacios sobrantes y códigos en minúscula.
  - Categoría y subcategoría que no corresponden.
  - Campos obligatorios vacíos.
  - Fecha 30 de febrero, fecha en formato `dd/mm/yyyy` y fechas de auditoría incoherentes.
  - Una coma sin comillas que desplaza las columnas.
- **Propuesta:** una tabla staging con las 120 filas tal cual (así "no se pierde ningún registro") más una carga normalizada que registra los rechazos con su motivo.
- **Orden sugerido:**
  1. Crear el repo y hacer el primer commit.
  2. Crear la carpeta `ia/`.
  3. Levantar Postgres.
  4. Decidir cómo tratar las trampas antes de codificar.
- **Pregunta al candidato:** en el login, ¿(a) hacerlo bien y documentarlo, o (b) hacerlo bien y además mantener el GET por compatibilidad como deprecated?

---

## Prompt 2 — Decisión y preparación del handoff

> Ok. Vamos con la opción B.
>
> Antes que nada, este chat es un primer chat de análisis para mi, no será con el que comience a hacer la prueba, por lo que quiero que me recomiendas que debo hacer y pedo pedirle a la sesión de Claude para que este comience y trabaje bien de principio a final (incluso que pueda meter otra IA y esta continúe el trabajo sin problema con total entendimiento). Recomiéndame el nombre de repositorio. Dime que carpetas/archivos debo pasar y que debo pedirle a la nueva sesión de Claude que haga en esta para comenzar bien.

### Qué hizo la IA

- Simuló la política de carga sobre el CSV para obtener los conteos esperados: 120 filas de origen → 108 productos, 11 rechazadas, 1 duplicado exacto, 5 categorías y 17 subcategorías.
- Generó `00-analisis-inicial.md`, con las decisiones D1–D14, el modelo de datos, la política de carga fila por fila, los endpoints y el cronograma.
- Generó `PROMPT_INICIAL.md`, el prompt de arranque para la sesión de implementación.

### Extracto de la respuesta

- **Nombre del repo:** `catalogo-productos-upc`.
- **Herramienta para implementar:** Claude Code abierto en la carpeta del repo, porque necesita ejecutar Docker, npm, migraciones y git, y verificar los resultados.
- **Continuidad entre IAs:**
  - `AGENTS.md` (lo leen todos los agentes).
  - `CLAUDE.md` (importa `AGENTS.md`).
  - `ia/planes/01-plan-implementacion.md` (plan con checkboxes).
  - `ia/bitacora.md` (incluye el "siguiente paso exacto").
  - `ia/decisiones.md` (lo aceptado, modificado o descartado).
- **ORM:** se recomendó Prisma por velocidad, con TypeORM como alternativa.

### Decisión del candidato

- **Opción B en el login:** `POST /auth/login` como endpoint principal y `GET /auth/login` como compatibilidad deprecated.
- El análisis se hace en un chat separado de la implementación.

---

## Prompt 3 — Cómo documentar este chat

> Explícame que debo poner en el la carpeta `ia/prompts/`? porque no existe el archivo `00-chat-analisis.md`. Como exporto o copio esta sesion en esa carepta?

### Respuesta

La IA generó este mismo archivo como transcripción de la sesión.

---

## Prompt 4 — Cierre del análisis

> Listo, entonces esta sesión ya finaliza. Falta que yo complete la sesión de "Qué acepté, modifiqué o descarté" y ejecute `PROMPT_INICIAL.md` para que se genere el `01-arranque.md` y ya la misma IA va a ir almacenando los promps para cumplir con el requerimiento de la prueba?

**IA (extracto):** confirmó el flujo y señaló tres cosas:
- Copiar los archivos al repo antes de ejecutar el prompt.
- Reemplazar el marcador del ORM y pegar solo la parte debajo de la línea.
- No confiar en que el agente guarde los prompts por su cuenta: recordárselo en las instrucciones importantes y revisar la bitácora al cerrar cada fase.

---

## Prompt 5 — Elección del ORM

> Y que me recomiendas mas? prisma o typeorm?

**IA (extracto):** recomendó **Prisma**, salvo que yo dominara más TypeORM, por estas razones:
- `upsert` nativo para una carga idempotente.
- `prisma db seed` como comando documentado.
- Migraciones rápidas y tipos generados.

Contras señalados: el `CHECK` del UPC hay que escribirlo a mano en la migración, el error `P2002` hay que traducirlo a 409 y el cambio de configuración de Prisma 7 puede dar problemas (fijar Prisma 6 si los da).

**Decisión:** Prisma. Durante la implementación se fijó la versión 6.19.3 (decisión I3).

---

## Prompt 6 — Alertas de GitGuardian

> Listo, mientras trabajamos, GitGuardian me notifico esto en el repo

(Capturas de dos alertas: "Generic High Entropy Secret" en `auth.service.spec.ts` y "Generic Password" en `load.service.ts`.)

**IA (extracto):** las clasificó como **falsos positivos**: un secreto ficticio de un test y credenciales públicas exigidas por el enunciado y guardadas con bcrypt. Recomendó marcarlas en GitGuardian como *test credential* y **no reescribir el historial**. Como opcional, generar el secreto del test al vuelo y documentarlo.

---

## Prompt 7 — Prompt para documentar las alertas

> Dejémoslo documento pero entonces dame el prompt para que la sesión de Claude lo haga

**IA:** generó un prompt para la sesión de implementación: secreto aleatorio en el test, una fila en `decisiones.md`, una línea en el README, bitácora y commits.

---

## Prompt 8 — Tercera alerta

> Modificalo porque hay una tercer alerta. Seguro que lo mejor es documentar no mas?

(Captura: "Generic Password" `'mala'` en `api/test/app.e2e-spec.ts`.)

**IA (extracto):** confirmó que bastaba con documentar, porque no había nada real que rotar ni proteger. Pero amplió el prompt con un refactor para evitar alertas futuras: centralizar las credenciales del seed y generar al vuelo las contraseñas y secretos de todos los tests.

---

## Prompt 9 — Cuestionamiento del refactor

> Y si es necesario hacer todo eso para "credenciales" que esta en los archivos de pruebas unitarias?

**IA (extracto):** reconoció que **no era necesario**. Las contraseñas incorrectas y los secretos ficticios en los tests son práctica normal y hacen el test más legible, y generarlos al vuelo solo serviría para callar al escáner. Entregó un prompt reducido: solo documentación (decisiones, README y bitácora) y marcar las alertas en GitGuardian. → Ver `03-gitguardian.md`.

---

## Prompt 10 — Revisión final del repositorio (solo lectura)

> Listo. Ya la sesion de claude termino con todo, revisa y no modifiques nada, solo dame tu opinion

**IA (extracto):** revisó el historial (30 commits), la API, el front, el README y `ia/`.

Valoró:
- Lo obligatorio y los extras completos a las 16:04.
- Detalles senior: HS256 forzado, hash de relleno contra *timing*, traducción de errores de Prisma, `useSyncExternalStore` para la sesión.
- La tabla de decisiones del README.

Mejoras señaladas:
1. Esta sección de aceptado, modificado y descartado era demasiado genérica.
2. Riesgo funcional: un evaluador que siga el PDF y envíe el token en el body recibiría 401. Propuso aceptarlo como respaldo *deprecated*, por coherencia con D5.
3. Preparar el argumento de D8 (semántica HTTP: un GET debe ser seguro e idempotente, RFC 9110).
4. `JWT_SECRET` por defecto y flags experimentales en `next.config.ts`.
5. Estudiar el código y practicar cambios en vivo sin IA antes de la defensa.

---

## Prompt 11 — Preocupación por el token en localStorage

> Me preocupa el tema del token en localStorage

**IA (extracto):** explicó el riesgo real. Solo es un problema con un XSS, y hoy está acotado: React sin HTML crudo, una CSP con `connect-src` que impide enviar datos a dominios ajenos y un token que expira. El argumento clave: **una cookie httpOnly no evita que un XSS actúe en nombre del usuario**; solo evita que lea el token. Planteó dos opciones:
- **A) Mantenerlo** como riesgo aceptado, mitigado y documentado.
- **B) Modelo híbrido con cookie httpOnly + `SameSite=Strict`:** la API sigue aceptando Bearer para Postman y los tests. Costaba entre 1 y 1,5 horas, tocaba el núcleo de la autenticación y contradecía HU-03 #4. Se haría en una rama y solo se integraría si estaba todo verde a las 21:30.

---

## Prompt 12 — Aclaración sobre la opción B

> y con el prompt de la opcion B seria un token por cookies HTTPOnly? o entendí mal?

**IA (extracto):** confirmó que, para el front, el token viajaría solo en la cookie httpOnly (localStorage vacío y token invisible para JavaScript). El "híbrido" se refiere a que la API seguiría aceptando Bearer. Aclaró un matiz: el login seguiría devolviendo `{ accessToken }` en el body, así que el front lo recibiría aunque no lo guardara. Existe una variante para evitarlo, que no recomendó para el plazo.

---

## Prompt 13 — Por qué la opción A

> Y porque aceptamos la opcion A? (dejarlo en el localStorage?)

**IA (extracto):**
1. No es un fallo objetivo como las demás trampas, sino un compromiso conocido de la industria.
2. Es un criterio de aceptación explícito (HU-03 #4).
3. La cookie no resuelve la causa de fondo, que es el XSS.
4. La cookie trae sus propios problemas: con el front y la API en dominios distintos exige `SameSite=None` y protección CSRF.
5. A tres horas del cierre, tocar la autenticación en las dos capas era un riesgo.

Reconoció que, desde el punto de vista estricto de la seguridad, **la cookie httpOnly es mejor** (OWASP) y que con más tiempo se haría.

---

## Prompt 14 — Decisión final sobre el token y su documentación

> Listo, dejemos la opcion A. Los riesgos y lo que ariamos en produccion esta documentado?

**Decisión del candidato:** **opción A**, con el riesgo documentado.

**IA (extracto):** revisó el repo. D13 estaba desactualizado (no mencionaba la CSP ni la evaluación de la cookie) y no había una sección consolidada de producción. Propuso, solo como documentación:
- Actualizar D13.
- Registrar la opción de la cookie como **evaluada y descartada**, con los motivos del candidato (I34).
- Añadir al README la sección "Limitaciones conocidas y qué se haría en producción".

---

## Qué acepté, modifiqué o descarté de esta sesión

### Aceptado
- **El análisis previo antes de escribir código.** Separé la sesión de análisis (claude.ai) de la de implementación (Claude Code) para planificar con calma y llegar a la implementación con las decisiones ya tomadas.
- **Las decisiones D1–D14.** Las revisé una por una contra el PDF. Coincido en que el PO, por su perfil no técnico, pidió prácticas inseguras, y que mi responsabilidad es entregar lo que el negocio necesita con buenas prácticas y documentando cada desviación.
- **La política de carga del CSV.** La tabla staging `raw_productos` cumple "no perder ningún registro" sin meter datos inválidos al catálogo. Los conteos esperados (108 / 11 / 1, 5 categorías y 17 subcategorías) los usé como criterio de verificación.
- **La estructura de continuidad entre IAs:** `AGENTS.md`, la bitácora con el "siguiente paso exacto", el plan con checkboxes y el registro de decisiones.
- **Prisma como ORM**, con la condición de fijar la versión 6 si la 7 complicaba la integración (y así ocurrió).

### Modificado
- **Login (D5).** La IA propuso dos caminos: (a) solo hacerlo bien, o (b) hacerlo bien y mantener el contrato del PDF. Al inicio elegí la **opción B** (mantener el GET como deprecated); después la cambié por la **A**: solo POST, y el GET responde 405, porque las credenciales nunca deben viajar en la URL. Prioricé los estándares de seguridad sobre la compatibilidad con un contrato que tenía un error del PO.
- **Plazo.** El correo decía "1 de noviembre". Confirmé con la IA que era un error (el PDF es del 26 de noviembre) y planifiqué con el límite real: 23:00 hora Colombia.
- **Alertas de GitGuardian.** Las resolví solo con documentación, no con cambios de código (ver "Descartado").

### Descartado
- **Refactor por las alertas de GitGuardian.** La IA propuso centralizar las credenciales del seed en un módulo y generar en tiempo de ejecución las contraseñas y secretos de los tests. Lo cuestioné: eran valores de prueba (una contraseña incorrecta a propósito, un secreto ficticio y las credenciales públicas del enunciado). La IA reconoció que era excesivo. Me quedé con clasificarlas como falsos positivos y documentarlas, porque el tiempo valía más en otras cosas.
- **Reescribir el historial de git para borrar esos valores.** No había secretos reales que proteger y habría destruido el historial incremental que se evalúa.
- **Una rama con la implementación literal del PDF.** Lo consideré para que el evaluador pudiera comparar, pero lo descarté. El correo aclara que las historias las escribió un PO no técnico, así que corregirlas es parte del trabajo. Una rama que implementa prácticas inseguras (contraseñas legibles, token sin expiración, secreto en el front) no aporta valor de negocio. La compatibilidad necesaria ya está en `main`, donde no es insegura.

### Cómo revisé lo que generó la IA
- Pedí una revisión de solo lectura del repo **dos veces** durante la implementación (al terminar F1 y al terminar todo), usando esta sesión como segunda opinión sobre el trabajo de la sesión de Claude Code.
- A partir de esas revisiones decidí qué corregir (secreto JWT por defecto, flags experimentales de Next.js) y qué dejar como estaba con su justificación.
