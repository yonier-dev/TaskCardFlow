# Arquitectura y entorno

[main.ts](../../src/main.ts) arranca NestJS, configura PORT o 3000 y activa shutdown hooks. [AppModule](../../src/app.module.ts) importa ConfigModule global, DatabaseModule [AuthModule](../../src/auth/auth.module.ts) y [BoardsModule](../../src/boards/boards.module.ts). [AppController](../../src/app.controller.ts) expone GET raíz. [DatabaseService](../../src/database/database.service.ts) carga la CA, elimina parámetros ssl que interferirían con la configuración, usa `rejectUnauthorized: true`, pool max 3, idle 30 s y timeout de conexión 10 s. Ejecuta SELECT 1 al iniciar y cierra el pool al terminar. [TS](../../tsconfig.json) usa NodeNext, ES2023 y strict, con ajustes de Nest y decoradores. [Nest CLI](../../nest-cli.json) compila de src a dist.

La inicialización figura en `9f9db78`, la restauración de configuración en `4b6a79f`, la corrección histórica de vulnerabilidades en `fc87a45`, limpieza de artefactos en `aa24de0` y `29efc8b`, y configuración/SSL en `a8ffbf7` y `efbd21a`. Esto acredita cambios versionados, no un resultado actual de npm audit.

## Desarrollo multiplataforma

Desde backend, usar Node 24 y npm para este proyecto. Se verificaron Node 24.22.3 y npm 12.2.3 en WSL. Usar un checkout y dependencias adecuadas para cada sistema (WSL, Linux, macOS o Windows nativo). En un entorno nuevo, instalar desde el lock con npm ci como preparación de desarrollo. Reutilizar dependencias existentes si coinciden con el lock. Ejecutar npm run build, npm test y npm run start:dev desde backend. El arranque conecta a la BD configurada, por lo que es obligatorio elegir el entorno previsto. Los mismos comandos sirven en PowerShell, Bash y zsh.

Los nombres de [env de ejemplo](../../.env.example) son DATABASE_URL, DATABASE_CA_PATH, PORT, NODE_ENV, JWT_SECRET y CORS_ORIGIN. La ruta de CA por defecto se resuelve desde el directorio de arranque. Configurar secretos a través de un canal privado. Mantener env real, dist, node_modules y caches fuera de Git. [Base de datos](../database/postgresql.md)

## Arquitectura objetivo

Mantener monolito modular. Controller adapta HTTP y DTO, guard valida sesión, service aplica reglas, el servicio de autenticación parametriza y proyecta SQL. DatabaseModule conserva un único pool. Proponer módulos auth/users, boards/members, lists/cards, selectors/labels, checklists/comments e history/metrics. La [configuración HTTP](../../src/http.ts) aplica prefijo de dominio, CORS, límites y filtro de errores. Mantener GET raíz de infraestructura. Usar una función para transacciones de tablero, proyector Card, helper WIP, cálculo selectorsVersion y escritor de eventos. Reutilizar estos componentes desde cada caso de uso compartido. [Plan](../planning/implementation-plan.md) · [Contrato](../api-contract.md)

KAN-37 incorpora M01/M02 en SQL versionado. La aplicación seguirá usando el mismo DatabaseService y no ejecutará migraciones al arrancar. Se conserva el trigger de actualización de tarjetas de REST V2.1. [Runbook](../../../database/migrations/README.md)

## Reutilización de identidad

Importar AuthModule en el módulo consumidor. Aplicar AuthGuard con UseGuards
y obtener AuthContext con el decorador CurrentAuth. Usar sub como ID del
usuario y sid como ID de sesión. El guard verifica JWT, vigencia, revocación
y pertenencia de la sesión.

En transacciones de tablero, usar SessionService.assertActive con el mismo
PoolClient y el modo share antes de bloquear el tablero. Volver a invocarlo
con ese cliente para revalidar vigencia antes de mutar. Para KAN-41,
PasswordService centraliza scrypt, AuthRateLimiter admite reautenticación por
IP y cuenta y SessionService.revokeForUser bloquea sesiones en orden UUID.
El consumidor debe adquirir primero el bloqueo de cuenta, validar su
credencial vigente y bloquear la sesión actual con el modo update de
assertActive.

[Guard](../../src/auth/auth.guard.ts) · [Sesiones](../../src/auth/session.service.ts)

## Perfil de usuario

[UsersModule](../../src/users/users.module.ts) importa AuthModule y
DatabaseModule. [UsersController](../../src/users/users.controller.ts)
registra EP-04 a EP-06 con AuthGuard y CurrentAuth.
[UsersRepository](../../src/users/users.repository.ts) concentra el SQL
parametrizado de lectura, bloqueo y actualización. [UsersService](../../src/users/users.service.ts)
reutiliza PasswordService, AuthRateLimiter y SessionService.

La escritura verifica la credencial fuera del lock, bloquea la cuenta con
`FOR NO KEY UPDATE`, compara la referencia de correo/hash y bloquea la sesión
actual con `assertActive` en modo update. Las revocaciones se ejecutan en la
misma transacción y en orden UUID. [photo.ts](../../src/users/photo.ts) valida
la Data URL, el base64 canónico, el MIME, los límites de bytes, dimensiones y
píxeles antes de persistir. [http.ts](../../src/http.ts) reserva el límite de
3 MiB para EP-05 y conserva 256 KiB para los demás cuerpos de la API.

## Infraestructura de tableros

[BoardCommonModule](../../src/common/board-common.module.ts) exporta
BoardTransactions, BoardEvents y KanbanProjection. El repositorio de
BoardsModule concentra el inventario y las escrituras de tableros.

BoardTransactions.read revalida la sesión dentro de una transacción READ ONLY
REPEATABLE READ. La mutación de un tablero existente usa mutate para adquirir
el bloqueo compartido de sesión y luego FOR UPDATE en el tablero. Después,
vuelve a leer el alcance y revalida sesión, rol y estado. Para crear tableros,
write usa el bloqueo de sesión y el INSERT bloquea la nueva fila hasta el commit.

BoardEvents.append escribe el evento con el actor autenticado y una copia
del nombre vigente usando el mismo PoolClient. KanbanProjection lee catálogos
y tarjetas en consultas de tamaño fijo por tablero. Agrega responsables y
etiquetas por separado, y calcula WIP y selectorsVersion sobre la proyección.
Las listas activas vacías conservan su entrada de WIP.

## Gestión de miembros

[MembersModule](../../src/members/members.module.ts) usa AuthGuard y la
infraestructura común de tableros. El repositorio resuelve las operaciones
por tablero y cuenta. En la baja bloquea las tarjetas afectadas por UUID
ascendente, elimina la membresía y deja que la FK retire las asignaciones.
El UPDATE de esas tarjetas activa el trigger existente, incluso en tarjetas
archivadas o retiradas. Kanban vuelve a calcular selectorsVersion a partir de
los vínculos vigentes. El evento MEMBER_REMOVED se inserta antes del commit.

[Integración futura de miembros](../jira/KAN-40.md#reconciliación-futura-en-angular)

## Listas y WIP

[ListsModule](../../src/lists/lists.module.ts) comparte los campos SQL de List
con Kanban. [BoardTransactions](../../src/common/board-transactions.ts) puede
resolver el tablero de un recurso dentro de la transacción y verificar
esa relación después de adquirir el bloqueo de tablero. La operación
lockBoardLists adquiere los bloqueos de listas por UUID ascendente para que
las siguientes tareas puedan aplicar el mismo orden.

[La proyección Kanban](../../src/common/kanban-projection.ts) deriva Wip con
listWip a partir de las tarjetas activas de cada lista activa. KAN-43 y
KAN-44 pueden reutilizar la forma List, el orden de bloqueos y la fórmula
listWip para evaluar admisión bajo el bloqueo del tablero. KAN-42 permite
sobreocupación por edición o restauración y refleja la capacidad disponible.

## Tarjetas y proyecciones

[CardsModule](../../src/cards/cards.module.ts) reutiliza el guard, las
transacciones de tablero y el escritor de eventos. La [proyección Card](../../src/common/card-projection.ts)
proporciona el mismo DTO a Kanban, alta, edición y detalle. Los agregados de
responsables y etiquetas se calculan por separado. El hash de los selectores
usa IDs de membresía y etiqueta ordenados, fecha de calendario y prioridad
de salida. KAN-45 usa el mismo cálculo al comparar y devolver la revisión.

La [proyección CardDetail](../../src/common/card-detail-projection.ts)
compone checklist, ítems y comentarios en la misma instantánea de solo
lectura. Resuelve el nombre actual de cada autor desde usuarios. KAN-46
puede reutilizar los proyectores de checklist y comentarios.

La admisión combina el bloqueo de lista y la fórmula WIP de KAN-42. El
repositorio obtiene la ocupación activa y la posición siguiente con el mismo
cliente. KAN-44 puede reutilizar el orden de bloqueos, la fórmula de capacidad
y las proyecciones de listas y tarjetas.

## Selectores y etiquetas

EP-25 usa la transacción de CardsService con el orden sesión, tablero,
lista y tarjeta. Proyecta la tarjeta bloqueada, compara la revisión y
aplica solo las altas y bajas de vínculos necesarias. Una actualización
de la fila conserva el resto de los campos y activa el trigger de fecha
también cuando el cambio solo afecta a vínculos. Las respuestas de
detalle, selectores y Kanban usan el mismo proyector Card.

LabelsModule usa BoardTransactions y la misma proyección Label del
catálogo Kanban. En el borrado captura y bloquea las tarjetas afectadas en
orden UUID, bloquea la etiqueta y deja a la FK limpiar sus vínculos. El
UPDATE posterior activa el trigger para todas las filas afectadas, incluso
archivadas o retiradas. Cada mutación efectiva agrega un único evento
mediante BoardEvents en el mismo cliente y antes del commit.

## Lectura del historial

EP-37 forma parte de BoardsModule. BoardTransactions.read revalida la
sesión y comparte la instantánea READ ONLY REPEATABLE READ entre la
autorización del tablero y la consulta parametrizada de historial.
BoardsRepository proyecta los eventos del tablero en una consulta ordenada
por `fecha_hora DESC, id_historial DESC`, compatible con el índice existente.
La consulta usa los datos persistidos del evento, incluidas las referencias
a tarjetas retiradas y el nombre histórico del actor. BoardEvents continúa
como escritor común dentro de las transacciones de mutación.

EP-11 entrega la proyección Kanban completa de recursos activos. La
búsqueda y los filtros se aplican en Angular sobre esa proyección, con
WIP calculado sobre el conjunto de tarjetas activas.

## Métricas del tablero

MetricsModule importa AuthModule y BoardCommonModule. EP-38 revalida la
sesión, autoriza ADMIN del tablero activo y consulta los conteos con el
mismo cliente PostgreSQL en READ ONLY REPEATABLE READ.

El repositorio agrega los conteos en una consulta parametrizada sobre las
listas activas. Usa LEFT JOIN por lista y tablero, con el predicado de
tarjeta activa compartido con Kanban en la condición de unión. COUNT sobre
el ID de tarjeta conserva las listas vacías con cero. La proyección
calcula el total y las proporciones respecto al máximo de la instantánea.
