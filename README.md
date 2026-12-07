# TaskCardFlow

TaskCardFlow es un proyecto académico de gestión de tareas para equipos. Su objetivo es organizar el trabajo en tableros Kanban, hacer visible el avance y facilitar el seguimiento de responsables, prioridades y actividad.

## Estado del proyecto

| Estado | Alcance |
| --- | --- |
| Implementado | Base de la aplicación Angular (KAN-21), sistema de diseño y catálogo responsive (KAN-22), pantallas de registro e inicio de sesión con formularios reactivos (KAN-23), gestión de tableros activos y archivados (KAN-24), miembros y roles (KAN-25), edición de perfil y cambio de contraseña (KAN-26), vista Kanban con gestión de listas (KAN-27), gestión básica de tarjetas (KAN-28), movimiento de tarjetas y límites WIP (KAN-29), detalles, responsables, vencimientos y prioridades (KAN-30), etiquetas, checklist y comentarios (KAN-31), y búsqueda, filtros e historial (KAN-32). |
| Simulado | El registro, la sesión, el perfil, la contraseña, los tableros, las membresías, las listas, las tarjetas, las etiquetas, los checklists, los comentarios y el historial usan datos temporales en memoria. El catálogo muestra componentes con datos de ejemplo. |
| Disponible en SQL | Modelo PostgreSQL para usuarios, tableros, membresías, listas y tarjetas, con etiquetas, responsables, checklists, comentarios e historial. |
| Pendiente | Estados formales de tarjeta para los indicadores Completadas y En curso, backend NestJS, autenticación real y conexión del frontend con la API REST. |

El [movimiento de tarjetas y los límites WIP](frontend/docs/drag-drop-wip.md) están disponibles en el tablero simulado.

La [búsqueda, los filtros y el historial](frontend/docs/search-filters-history.md) operan sobre el tablero activo. La consulta del historial en el mock se reserva a ADMIN.

El [diálogo de Métricas](frontend/docs/metrics.md) muestra el total de tarjetas activas y su distribución por lista a los administradores del tablero.

## Arquitectura y estructura

**Frontend actual:** Angular 22, TypeScript 6, HTML y CSS. Usa componentes standalone, Angular Router, Reactive Forms y recursos visuales locales. `provideHttpClient()` está configurado para la futura integración.

**Arquitectura prevista:** el frontend Angular se comunicará mediante una API REST con NestJS, que aplicará las reglas de negocio y accederá a PostgreSQL. `backend/` es una carpeta reservada. Los scripts SQL pueden prepararse por separado del frontend.

| Ruta | Contenido |
| --- | --- |
| `frontend/src/app/features/` | Pantallas de acceso, Mis tableros, vista Kanban, diálogos de perfil y catálogo del sistema de diseño. |
| `frontend/src/app/shared/` | Navegación y diálogo reutilizables. |
| `frontend/src/app/mocks/` | Simulación local de autenticación, tableros, membresías, listas y tarjetas. |
| `frontend/src/styles/` | Tokens del sistema de diseño. |
| `frontend/public/` | Emblema y fuente local. |
| `frontend/docs/` | Guías técnicas de las funcionalidades y del sistema de diseño, e inventario de Figma. |
| `backend/` | Espacio para el futuro servicio NestJS. |
| `database/` | Esquema, datos ficticios y ejemplos SQL. |

## Requisitos previos

| Herramienta | Requisito |
| --- | --- |
| Git | Disponible en la terminal. [Instalación oficial de Git](https://git-scm.com/install/) |
| Node.js | Angular 22 admite Node.js **22.22.3 o posterior dentro de la rama 22**, **24.15.0 o posterior dentro de la rama 24**, o **26.x**. Selecciona una versión LTS compatible con tu sistema y arquitectura. [Compatibilidad de Angular](https://angular.dev/reference/versions) · [Descargas oficiales de Node.js](https://nodejs.org/en/download) |
| npm | Usa la versión incluida en la distribución de Node.js elegida. El manifiesto declara `npm@11.21.3` y el entorno de referencia usa npm 12.2.3. [Instalación de Node.js y npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/) |
| PostgreSQL y `psql` | Requeridos para preparar la base de datos. El esquema usa `gen_random_uuid()`, disponible desde PostgreSQL 13. Instala una versión de PostgreSQL con soporte vigente y las herramientas de línea de comandos. [Descargas oficiales de PostgreSQL](https://www.postgresql.org/download/) |

### Instalación por sistema operativo

| Sistema | Preparación |
| --- | --- |
| Linux | Instala Git y Node.js con npm desde los repositorios de Arch Linux, Ubuntu o Debian si ofrecen una versión de Node.js compatible. Si los paquetes disponibles son demasiado antiguos, usa una distribución compatible de Node.js desde su página oficial. Para PostgreSQL, sigue la guía de tu distribución e instala el cliente `psql` junto con el servidor. |
| Windows | Instala Git para Windows y Node.js con npm usando los instaladores correspondientes a tu arquitectura. Instala PostgreSQL con las herramientas de línea de comandos. Abre una nueva sesión de PowerShell para que tome los cambios de `PATH`. WSL 2 es una alternativa opcional. Si eliges WSL, instala las herramientas en la distribución y ejecuta allí los pasos de Linux. [Guía de WSL 2](https://learn.microsoft.com/es-es/windows/wsl/install) · [Instalador de PostgreSQL para Windows](https://www.postgresql.org/download/windows/) |
| macOS | Instala Git con el instalador o las herramientas de línea de comandos que indica su guía oficial. Para Node.js y PostgreSQL, elige el instalador o binario para **Intel (x64)** o **Apple Silicon (arm64)**, según corresponda. Las opciones nativas incluyen instaladores descargables y, para PostgreSQL, Postgres.app. [Software de PostgreSQL para macOS](https://www.postgresql.org/download/macosx/) |

**Estado de compatibilidad.** Las instrucciones cubren Linux, Windows nativo y macOS nativo. El frontend se ha verificado en **Arch Linux en WSL 2 con Node.js 24.22.3 y npm 12.2.3**. La ejecución nativa en Windows y macOS y en otras distribuciones de Linux queda pendiente de verificación en este proyecto. WSL 2 sirve como entorno de referencia y es opcional para quienes usan Windows.

## Clonar y ejecutar el frontend

Comprueba que la terminal reconoce las herramientas con `git --version`, `node --version` y `npm --version`. Ejecuta estos mismos comandos en Linux, PowerShell o la terminal de macOS:

```text
git clone --branch yonier https://github.com/yonier-dev/TaskCardFlow.git
cd TaskCardFlow
cd frontend
npm ci
npm start
```

Si GitHub solicita acceso, usa una cuenta con permisos sobre el repositorio. Para probar una rama concreta, selecciónala antes de ejecutar `npm ci`. En PowerShell, si la política de ejecución bloquea `npm.ps1`, usa `npm.cmd` en los comandos de npm.

Abre [http://localhost:4200/](http://localhost:4200/). Para compilar en producción, ejecuta `npm run build` desde `frontend/`. La salida del navegador queda en `frontend/dist/taskcardflow/browser/`. El frontend actual funciona sin un servidor NestJS ni una instancia PostgreSQL.

| Ruta | Comportamiento |
| --- | --- |
| `/` | Redirige a `/login`. |
| `/login` | Inicia sesión con una cuenta de demostración creada en la misma pestaña y redirige a `/boards`. |
| `/register` | Registra una cuenta de demostración. El campo **ID de usuario** recibe el correo electrónico. |
| `/boards` | Consulta tableros propios y compartidos. Permite crear tableros y administrar aquellos en los que tienes rol ADMIN. Permite abrir un tablero activo. Desde la navegación puedes editar tu perfil o cambiar la contraseña de demostración. |
| `/boards/:boardId` | Abre el Kanban de un tablero activo accesible. Los administradores gestionan listas, membresías, tarjetas y sus selectores. Los miembros conservan la creación y edición básica en la simulación. El observador puede abrir los detalles en solo lectura. |
| `/design-system` | Muestra el catálogo de componentes, tokens y estados visuales. |
| Ruta desconocida | Redirige a `/login`. |

Para probar el acceso, registra un correo y una contraseña ficticios y usa el enlace **Iniciar sesión** en esa misma pestaña. La recarga reinicia las cuentas, la sesión, los tableros y las listas de demostración. El flujo funciona sin tokens ni conexión a PostgreSQL. Usa `localhost` para que Web Crypto esté disponible. Consulta la [guía de autenticación y pruebas](frontend/docs/auth.md).

## Preparar PostgreSQL

### Comprobar el servidor y el cliente

| Sistema | Puesta en marcha |
| --- | --- |
| Linux | En Arch Linux, inicializa el directorio de datos si es una instalación nueva. En sistemas con systemd, comprueba el servicio con `systemctl status postgresql` e inícialo con el mecanismo indicado por tu distribución. En Ubuntu y Debian, `pg_lsclusters` permite verificar que el clúster elegido esté en estado `online` y consultar su puerto. [Arch Linux](https://wiki.archlinux.org/title/PostgreSQL) · [Ubuntu](https://documentation.ubuntu.com/server/how-to/databases/install-postgresql/) · [Debian](https://www.postgresql.org/download/linux/debian/) |
| Windows | En la aplicación **Servicios**, localiza el servicio de PostgreSQL creado por el instalador e inícialo si está detenido. Si PowerShell no encuentra `psql`, agrega a `PATH` la carpeta `bin` de PostgreSQL y abre otra sesión. |
| macOS | Inicia la instancia con el administrador del instalador o abre Postgres.app e inicia su servidor. Si la terminal no encuentra `psql`, agrega a `PATH` la carpeta de ejecutables que indique tu instalación. |

Desde una terminal, ejecuta:

```text
psql --version
pg_isready -h localhost -p 5432
```

`psql --version` confirma que el cliente está en `PATH`. `pg_isready` comprueba si el servidor acepta conexiones en el host y puerto indicados. Para comprobar también el acceso de tu rol, ejecuta `psql -X -h localhost -p 5432 -U TU_ROL -d postgres -c "SELECT current_user;"`. [Referencia de pg_isready](https://www.postgresql.org/docs/current/app-pg-isready.html)

### Crear la base y cargar los scripts

Los comandos son los mismos en los tres sistemas. Desde la raíz del repositorio, reemplaza `TU_ROL` por un rol existente con permiso para crear la base y ejecutar el esquema. Ajusta `localhost`, `5432` y, si corresponde, la base administrativa `postgres` a tu instalación. Usa el método de autenticación configurado. Si `psql` solicita contraseña, ingrésala en el aviso de la terminal. En Linux o macOS, si tu instalación usa un socket local con autenticación del sistema, sigue la guía de tu distribución y omite `-h localhost` al usar esa conexión.

```text
psql -X -h localhost -p 5432 -U TU_ROL -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE taskcardflow;"
psql -X -h localhost -p 5432 -U TU_ROL -d taskcardflow -v ON_ERROR_STOP=1 -f database/schema.sql
psql -X -h localhost -p 5432 -U TU_ROL -d taskcardflow -v ON_ERROR_STOP=1 -f database/seed.sql
psql -X -h localhost -p 5432 -U TU_ROL -d taskcardflow -v ON_ERROR_STOP=1 -f database/examples.sql
```

| Archivo | Propósito |
| --- | --- |
| [schema.sql](database/schema.sql) | Crea 12 tablas y 17 claves foráneas en una transacción. Ejecútalo una vez sobre una base vacía. |
| [seed.sql](database/seed.sql) | Carga cuatro usuarios y dos tableros ficticios, con UUID fijos, membresías y datos de actividad. Ejecútalo una vez después del esquema. El marcador de contraseña de estos usuarios es deliberadamente inválido. |
| [examples.sql](database/examples.sql) | Usa la carga inicial para demostrar consultas y operaciones, como crear, asignar, mover y archivar tarjetas. Termina con `ROLLBACK` y puede repetirse. |

Los ejemplos se ejecutan en orden porque algunos usan filas creadas en pasos anteriores. Conserva la transacción si ejecutas por separado un bloque que modifica varias tablas. `CURRENT_TIMESTAMP` conserva la hora inicial de la transacción, por lo que varias acciones pueden mostrar la misma marca temporal. Los scripts se revisaron estáticamente y queda pendiente ejecutarlos en una instancia de pruebas. [Modelo relacional V1.0](https://lucid.app/lucidchart/154bcaa3-f36d-480f-bf3e-a319cf0d77dd/edit) · [DER V2.0](https://lucid.app/lucidchart/6fa2d66c-2ec3-4ebf-bc78-85c8aeff0499/edit#der)

### Reglas para la futura integración

El esquema aplica claves, unicidad, obligatoriedad y comprobaciones de fila. NestJS deberá usar un rol de aplicación con permisos limitados y recibir la configuración por `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD`, con las credenciales fuera del repositorio. Cada operación atómica debe utilizar una sola conexión.

- **Acceso y roles.** Verificar la membresía y el permiso de cada operación. `ADMIN` gestiona el tablero, `MIEMBRO` colabora según permisos y `OBSERVADOR` tiene acceso de lectura. Crear tablero, membresía del creador e historial en una transacción. Proteger esa membresía contra retiro o degradación.
- **Identidad.** Recortar el correo y aplicar la misma comparación `lower(correo)` al registrar y buscar, de acuerdo con el índice único. Generar el hash antes de guardar la contraseña, rechazar el marcador ficticio y excluir hashes de las respuestas.
- **Pertenencia.** Resolver el tablero de una tarjeta a través de su lista. Mantener movimientos, etiquetas, responsables e historial con tarjeta dentro del mismo tablero. Validar el permiso de escritura para publicar comentarios.
- **WIP y orden.** Bloquear la lista de destino para comprobar el límite en altas, duplicados, traslados, restauraciones y cambios del límite. El criterio de contar solo tarjetas activas sigue pendiente de confirmación. Las posiciones empiezan en cero, admiten huecos y las filas archivadas participan en la unicidad. Bloquear el tablero al ordenar listas y las listas en orden fijo al mover tarjetas. Diferir la unicidad dentro de la transacción cuando se intercambien posiciones.
- **Historial y fechas.** Registrar los cambios en la misma transacción y limitar al rol de aplicación a consultar e insertar en el historial. Actualizar `tarjetas.fecha_actualizacion` al editar, mover o archivar. Retirar asignaciones con `DELETE` y registrar el evento.
- **Borrado físico.** RF-05 y CU-16 requieren eliminar tarjetas y RN-05 exige historial inmutable. Las referencias de historial con `NO ACTION` bloquean el borrado físico de tarjetas referenciadas. El mock oculta las tarjetas retiradas y conserva sus IDs. La estrategia de auditoría en el backend queda pendiente. El archivado es una operación distinta. La única cascada del esquema elimina los ítems cuando se elimina su checklist.

## Diseño y documentación técnica

El sistema de diseño reutiliza tokens CSS, el emblema original y la fuente Inter local. Las referencias de evaluación son 1180 × 740 px para escritorio y 390 × 844 px para celular. [Prototipos de TaskCardFlow en Figma](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4)

- [Sistema de diseño y componentes](frontend/docs/design-system.md)
- [Inventario de 44 prototipos y un frame auxiliar](frontend/docs/figma-frames.json)
- [Autenticación simulada y casos de prueba](frontend/docs/auth.md)
- [Gestión de tableros y simulación](frontend/docs/boards.md)
- [Perfil de usuario y cambio de contraseña](frontend/docs/profile.md)
- [Vista Kanban y gestión de listas](frontend/docs/kanban.md)
- [Miembros y matriz de permisos](frontend/docs/members.md)
- [Gestión de tarjetas, detalles y selectores](frontend/docs/cards.md)
- [Referencia de psql](https://www.postgresql.org/docs/18/app-psql.html) y [conexión a bases de datos en NestJS](https://docs.nestjs.com/techniques/database)

## Auditoría del frontend

Consulta el [índice V2.0](frontend/docs/audit/v2.0/00-index.md) y el [informe histórico V1.0](frontend/docs/audit/01-executive-summary.md). Con las dependencias instaladas, ejecuta las pruebas reproducibles desde la raíz.

```sh
cd frontend
node tests/audit/run.mjs --coverage
npm run build
git diff --check
npm audit --json
```

## Colaboración y licencia

Antes de trabajar, comprueba la rama asignada y el estado local con `git status --short --branch`. Identifica la actividad en Jira, limita los cambios a su alcance y registra cómo los validaste. En la revisión en GitHub, incluye la clave de Jira y el resultado de las pruebas. Actualiza el estado de la actividad cuando el equipo apruebe la entrega.

El proyecto está bajo la [licencia MIT](LICENSE), que acredita a Yonier Vega. La fuente Inter se distribuye con su [licencia SIL Open Font License 1.1](frontend/public/fonts/OFL.txt).
