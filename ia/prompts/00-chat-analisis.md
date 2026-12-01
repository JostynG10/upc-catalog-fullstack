# 00 — Chat de análisis previo (claude.ai)

- **Herramienta:** Claude (modelo Claude Opus 5.5) en claude.ai, con acceso de lectura a la carpeta del paquete de la prueba.
- **Fecha:** 2026-12-01, de 11:19 a 11:50 hora Colombia.
- **Objetivo:** analizar el enunciado y los datos **antes** de escribir código, detectar las trampas y preparar el arranque de la sesión de implementación.
- **Resultado:** `ia/planes/00-analisis-inicial.md` y el prompt de arranque `ia/prompts/01-arranque.md`.

> Los prompts del candidato están **textuales**. Las respuestas de la IA aparecen como **extractos resumidos**.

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

## Qué acepté, modifiqué o descarté de esta sesión

> Completar a mano.

- Aceptado: Aceptada la explicación, recomendaciones, detalles y estructuración que me recomendó la IA.
- Modificado: Sin modificaciones a lo sugerido.
- Descartado: Sin descartes a lo sugerido.
