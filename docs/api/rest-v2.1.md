# TaskCardFlow

## Contrato REST V2.1

Universidad del Valle, Sede Tuluá

Desarrollo de Software I, Grupo D

Especificación académica del servicio de aplicación

8 de diciembre de 2026

Revisión de referencia: `efbd21a739f9783fb5fc71cd7a03ba50dcdef3a7` · Rama `yonier`

Versión documental V2.1 · Base pública `/api/v1` · 38 operaciones

## 1. Objetivo y alcance

La API permite sustituir los mocks Angular conservando los flujos actuales de identidad, perfil, tableros, Kanban, miembros, listas, tarjetas, seguimiento, historial y métricas. El alcance incluye 46 unidades de servidor, 20 de interfaz local y tres de demostración o navegación sin dependencia nueva. El catálogo se mantiene en 38 operaciones porque las correcciones se pueden aplicar a las rutas existentes.

Se adopta el comportamiento autorizado de Angular cuando existe diferencia con V1.1. La sección de reservas identifica obligaciones cuya confirmación oficial sigue pendiente. La compatibilidad descrita es documental. El código de referencia contiene una aplicación Angular con mocks y un servicio NestJS con la ruta raíz y la conexión PostgreSQL. La implementación y las pruebas integradas que se especifican aquí son posteriores.

## 2. Arquitectura y protocolo HTTP

Angular usa servicios HTTP y un adaptador de señales. NestJS organiza identidad, tableros y miembros, Kanban, seguimiento e informes como módulos de un mismo servicio. Cada módulo reutiliza DatabaseService, pg y consultas parametrizadas. Conservar Supabase Session Pooler, TLS con CA y hostname verificados, pool máximo de tres conexiones por proceso y cierre ordenado. Las credenciales y JWT_SECRET son variables protegidas del entorno. En despliegue, verificar el Session Pooler efectivo y grants con credenciales de prueba aisladas. No se requieren ORM, cola, búsqueda externa, WebSocket ni otro almacén para el alcance inicial.

Todas las rutas del catálogo usan `/api/v1`, HTTPS fuera del entorno local y JSON UTF-8 para cuerpos de solicitud y respuestas con contenido. Las respuestas de error usan el tipo JSON. Las escrituras con cuerpo requieren `Content-Type: application/json`. En el origen Angular permitido, configurar CORS para Authorization, Content-Type e If-Match y los métodos de este catálogo. No se aceptan query params en estas 38 operaciones. En los PATCH, los campos indicados con ? son opcionales, los demás son requeridos y null solo es válido cuando se declara. Los PATCH de campos editables rechazan el cuerpo vacío, las propiedades desconocidas y los tipos incorrectos. Un campo omitido conserva el valor. Los GET y operaciones con «Sin cuerpo» rechazan un cuerpo no vacío. No coercionar cadenas o números a booleanos.

Los parámetros terminados en Id que aparecen en una ruta son UUID obligatorios. userId identifica la cuenta objetivo dentro del tablero. assigneeIds son IDs de membresía. sourceId y destinationId identifican listas. beforeId identifica una tarjeta ancla. Las respuestas con contenido llevan los campos definidos incluso cuando son null o arrays vacíos. 204 no lleva cuerpo. Los 201 solo envían Location cuando existe GET de recurso individual definido: EP-21 apunta a la ruta EP-20. No se anuncian rutas sintéticas para el resto. Aplicar Cache-Control: no-store a respuestas de esta API, incluidos identidad, fotos y datos de tablero.

### Estados y errores

`ApiError` tiene `code: string` y `message: string` obligatorios, y `field?: string` para indicar nombre o ruta de campo afectado. El cliente decide por status y code. Los mensajes no incluyen SQL, credenciales, enlaces a recursos ajenos ni valores de entrada sensibles.

```json
{"code":"WIP_FULL","message":"La lista alcanzó su límite WIP","field":"destinationId"}
```

| HTTP y código | Regla |
| --- | --- |
| 200, 201, 204 | Éxitos descritos en cada ficha. |
| 400 VALIDATION_ERROR | JSON, UUID, campos requeridos/opcionales, tipos y límites. field se incluye si el error se puede localizar. |
| 400 INVALID_RELATION | IDs repetidos en uno de los arrays de EP-25. |
| 401 UNAUTHENTICATED | Bearer faltante, inválido, expirado o revocado en operación protegida. EP-03 admite el reintento ya revocado bajo su regla específica. |
| 401 INVALID_CREDENTIALS | Login inválido con mensaje idéntico para correo desconocido y contraseña incorrecta. |
| 403 FORBIDDEN | El actor pertenece al tablero pero carece de autorización para la operación. |
| 403 CURRENT_PASSWORD_INVALID | Reautenticación inválida con sesión válida en EP-05 o EP-06. Mantener sesión y foco de formulario. |
| 404 NOT_FOUND | Entidad inexistente o ajena, con respuesta indistinguible. En EP-13, cuenta objetivo no encontrada tras autorizar ADMIN. Una tarjeta retirada está fuera del recurso activo. |
| 409 ARCHIVED o ALREADY_IN_STATE | Archivo incompatible o repetición explícita de una acción de archivo/restauración. |
| 409 EMAIL_DUPLICATE, MEMBER_DUPLICATE, CREATOR_PROTECTED, CHECKLIST_EXISTS | Restricción de unicidad o invariancia documentada en su ficha. |
| 409 WIP_FULL, STALE_SOURCE, STALE_ANCHOR, POSITION_LIMIT | Capacidad, orden, origen obsoleto o agotamiento del entero de posición. No revelar la existencia de anclas ajenas. |
| 409 INVALID_RELATION | Un identificador de relación de EP-25 no está disponible en el ámbito autorizado. Respuesta genérica para identificadores inexistentes, borrados o ajenos. |
| 412 STALE_EDIT; 428 PRECONDITION_REQUIRED | EP-25: revisión válida en formato pero obsoleta; o ausencia de If-Match. If-Match con valor múltiple, wildcard o formato inválido da 400 VALIDATION_ERROR. |
| 413 BODY_TOO_LARGE; 415 UNSUPPORTED_MEDIA_TYPE | Cuerpo mayor que el permitido o formato de contenido HTTP incorrecto en una escritura con JSON. |
| 429 RATE_LIMITED | Límite de intentos definido para registro, login y reautenticación. Incluir Retry-After en segundos. |
| 500 INTERNAL_ERROR; 503 SERVICE_UNAVAILABLE | Error interno genérico o base no disponible, timeout de lock/transacción o contención transitoria que agotó reintentos. |

En protegidas, validar sesión primero. Resolver alcance antes de revelar existencia o estado. Ante falta de membresía devolver 404. Si existe membresía, comprobar rol antes de revelar estado operativo y devolver 403 o 409 según corresponda. En una lectura de recursos activos, un hijo fuera de ese ámbito no habilita salida automática del tablero. Los errores de límites/parseo del servidor pueden ocurrir antes de ejecutar el guard. Cada ficha añade sus estados específicos a los generales aplicables. Ante unicidad y FK, traducir por restricción conocida, evitando clasificar indiscriminadamente errores inesperados como 409.

## 3. Identidad, sesiones y perfil

Bearer JWT con expiración de 3600 segundos desde la emisión y sin refresh inicial. Firmar con HS256 y clave aleatoria de al menos 32 bytes, exclusiva del entorno. Fijar algoritmo permitido, `iss=taskcardflow`, `aud=taskcardflow-api`, sub UUID de usuario, sid UUID de sesión, iat y exp en segundos UTC. Validar firma, claims, expiración de JWT y de fila, identidad sub→sesión y revocada_en null. Usar reloj del servidor. Angular conserva el token en memoria, limpia sesión al recargar y nunca lo registra. Después de un 401 de una operación protegida, limpiar y volver a login. Un 401 del formulario de ingreso alimenta solo sus mensajes.

Scrypt asíncrono versionado con sal aleatoria de 16 bytes, salida de 64 bytes, N=32768, r=8, p=3, maxmem=64 MiB. Guardar parámetros, sal y derivado en password_hash. Verificar con comparación constante y mecanismo de coste comparable cuando la cuenta no existe o tiene marcador inválido. Limitar a dos derivaciones concurrentes por proceso; aplicar 10 intentos por minuto por IP y operación en registro/login/reautenticación, y 5 por minuto por correo normalizado en login o por cuenta autenticada en reautenticación. Responder 429 con Retry-After y aplicar contadores también a correos inexistentes. Con un proceso el limitador puede vivir en memoria. Limitar recursos detrás de proxy usando solo IPs de proxy explícitamente confiables.

Serializar cambios de correo, cambio de contraseña y apertura de sesión con FOR NO KEY UPDATE en la fila usuarios, sin modificar id_usuario. Este modo sigue siendo compatible con el FOR KEY SHARE que toma PostgreSQL al insertar referencias de historial o membresías y evita un ciclo entre la fila de usuario y el lock compartido de sesión de las mutaciones del tablero. Derivar/verificar hash fuera del lock, guardar referencia a correo/hash leídos y comparar con valores vigentes dentro de la transacción antes de insertar sesión o cambiar credencial. Si cambiaron, rechazar credencial obsoleta con el código correspondiente y sin emitir sesión. En EP-05/06 bloquear la sesión actual con FOR UPDATE y verificarla después de bloquear cuenta. Si una revocación cruza varias sesiones, aplicar el cambio solo después de adquirir sus locks en orden de UUID y dentro de la misma transacción. En EP-02 insertar fila con creada_en y expira_en consistentes con las marcas de emisión y confirmar antes de devolver JWT. Si la respuesta se pierde se aceptan sesiones paralelas legítimas, con expiración y limpieza. Cambio de correo revoca las demás sesiones, cambio de contraseña revoca todas, ambas con el cambio en el mismo commit. Al confirmar 204 de cambio de contraseña, Angular limpia token y muestra confirmación antes de llevar a login. Si la respuesta se pierde, reconciliar con EP-04, sin reintentar automáticamente una escritura de credencial.

Para escrituras de tablero, además del guard, leer y retener el lock compartido de la fila sesión antes del lock del tablero. Si la sesión fue revocada antes de adquirirlo, rechazar. Revalidar vigencia temporal tras adquirir el lock del tablero y antes de mutar. La revocación espera las escrituras autorizadas que ya tomaron ese lock; las posteriores no pasan. Logout toma lock exclusivo de la fila sesión y no adquiere locks de tablero. Las lecturas de tablero revalidan sesión/membresía en su instantánea. Si una lectura empezó antes de la revocación puede completar dicha instantánea; Angular descarta respuestas tardías al cerrar sesión.

### Carga de foto y credenciales

Foto es Data URL propia de JPEG, PNG o WebP estático, base64 canónico, sin datos remotos ni SVG. Comprobar bytes reales con un decodificador acotado y coincidencia de MIME, 1 a 2 097 152 bytes decodificados y hasta 4096 px por dimensión y 16 777 216 píxeles. Rechazar animación, formato inválido y contenido de decodificación incompleta sin guardar. Configurar máximo 3 MiB de JSON únicamente en EP-05 y 256 KiB para los demás cuerpos, aplicando idénticos límites en API y proxy. No aceptar cuerpos comprimidos en las escrituras de este alcance, con 415 si Content-Encoding es distinto de identity. Verificar límite antes de decodificar, devolver 413 por exceso de tamaño y 400 por formato o dimensiones inválidas. photo null elimina foto, omitir deja intacta. El TEXTO de usuarios.foto_perfil conserva solo la representación admitida. El formulario Angular puede seguir con FileReader y previsualización; el servidor decide si los bytes son aceptados.

## 4. Tipos y proyecciones

| Tipo | Forma, validación y serialización |
| --- | --- |
| UUID | Cadena UUID canónica en grupos 8-4-4-4-12 hexadecimales. Aceptar mayúsculas y normalizar a minúsculas. |
| Instant | Fecha/hora UTC ISO 8601 con milisegundos. En PostgreSQL TIMESTAMPTZ. |
| Fecha | YYYY-MM-DD, calendario real, sin año 0000. SQL DATE. dueAt se construye en servidor como ese día a 00:00:00.000Z. En Angular date input recibe dueAt.slice(0,10) o vacío para null. |
| Role | ADMIN, MIEMBRO u OBSERVADOR. Rol local al tablero. |
| Category | TODO, IN_PROGRESS, DONE o null. Solo lectura en esta versión. |
| Priority | Baja, Media o Alta. SQL BAJA, MEDIA, ALTA. Nullable donde se indica. |
| Nombre120, Nombre80, Título | Texto recortado no blanco, 1–120, 1–80 y 1–200 unidades UTF-16 respectivamente, iguales a los límites de Angular. Se rechazan NUL y Unicode mal formado. |
| Email | trim, minúsculas, formato de correo equivalente al validador de Angular, máximo 254 unidades UTF-16. SQL lower(correo) único, incluso ante carreras. |
| ClaveNueva, ClaveActual | 8–128 y 1–128 caracteres Unicode, respectivamente, medidos por puntos de código. Sin trim ni normalización. NUL y Unicode mal formado se rechazan. |
| TextoRequerido, TextoNullable | Texto trim no blanco para el primero. Para el segundo null o texto; trim vacío se guarda como null. Estos textos se acotan por el cuerpo máximo establecido, sin límites de campo nuevos. NUL y Unicode mal formado se rechazan. |
| Color; WipLimit | # y exactamente seis dígitos hex, salida uppercase. WIP entero entre 1 y 2 147 483 647 o null para ilimitado. |
| Foto | Data URL válida según sección 3. En campos nullable, null elimina o indica ausencia. |
| Posición, conteo | Entero no negativo. La posición comienza en 0, admite huecos y queda acotada por INTEGER de PostgreSQL. Conteos se devuelven como enteros JSON exactos. |
| Revisión de selectores | SHA-256 hexadecimal en minúsculas, 64 caracteres. Véase sección 6. |

Los nombres de campo siguientes son exactos. Cuando no se indica otro tipo, los nombres, códigos de acción y contenido son strings. Todos los campos de respuesta son obligatorios.

| DTO | Campos |
| --- | --- |
| User | id UUID, name, email, photo null o Foto. Solo identidad propia. |
| Login | accessToken string JWT, expiresIn int 3600, user User. |
| BoardSummary | id UUID, creatorId UUID de usuario, name, createdAt Instant, archived boolean, role Role de quien solicita. |
| Member | id UUID de membresía, boardId UUID, userId UUID, role Role, name, email, isCreator boolean. |
| Person | id UUID de membresía, userId UUID, name. |
| List | id UUID, boardId UUID, name, position int, archived boolean, wipLimit WipLimit, category Category. |
| Card | id UUID, listId UUID, title, description null o string, createdAt Instant, updatedAt Instant, dueAt null o Instant, position int, archived boolean, priority null o Priority, assigneeIds UUID[], labelIds UUID[], selectorsVersion Revisión de selectores. |
| Label | id UUID, boardId UUID, name, color Color canónico. |
| Item | id UUID, checklistId UUID, description, completed boolean. |
| Checklist | id UUID, cardId UUID, name, items Item[]. |
| Comment | id UUID, cardId UUID, authorId UUID de usuario, content, createdAt Instant, authorName string. Nombre actual. |
| Activity | id UUID, boardId UUID, cardId null o UUID, actorId UUID de usuario, actorName null o string, action string, detail string, createdAt Instant. actorName null significa no comprobable para filas anteriores a la migración. |
| Wip | listId UUID, limit WipLimit, activeCount int, available null o int, full boolean. available es null sin límite y max(0,limit−activeCount) con límite. full es false sin límite o activeCount≥limit. |
| Kanban | board BoardSummary, lists List[], cards Card[], people Person[], labels Label[], wip Wip[]. cards se agrupa en Angular por listId, incluido arreglo vacío para listas sin tarjetas. |
| CardDetail | card Card, checklist null o Checklist, comments Comment[]. |
| MoveResult | lists {listId UUID, cards Card[], wip Wip}[]. Una fila por lista afectada, sin duplicar origen/destino iguales. cards puede ser []. |
| Metrics | total int, rows {id UUID de lista,name,count int,relative number}[], completed null, inProgress null. relative es porcentaje finito respecto al máximo de filas sin filtros. |

### Convenciones de colecciones

Todos los arrays de IDs de selectores serializan un conjunto sin duplicados, con salida ordenada por UUID ascendente. El orden que Angular utiliza para presentar nombres y etiquetas se resuelve contra el catálogo/directorio. En Kanban, listas por posición/id ascendente, tarjetas por el mismo orden de listas y por posición/id dentro de lista. Directorio mínimo por fecha de membresía/id y etiquetas por id ascendente. Wip sigue el orden de lista. En MoveResult el origen va primero y el destino después, cuando son distintos. En Metrics, filas por posición/id de lista. Checklist y comentarios respetan sus órdenes establecidos en EP-20. No aplicar límites silenciosos de colección o paginación al reemplazar las vistas actuales. Si el volumen supera el entorno académico, medir e incorporar paginación mediante revisión de contrato, no truncar los datos con los que Angular filtra.

## 5. Permisos y estados

A = ADMIN, M = MIEMBRO, O = OBSERVADOR, S = sesión propia, P = público. A/M/O solo aplican a miembros vigentes del tablero objetivo. Máximos y reglas por estado se aplican también en servidor. La matriz de catálogo constituye la matriz completa por endpoint; la siguiente explicita los permisos de campo y excepciones de estado.

| Acción o campo | A | M | O | Estado y alcance |
| --- | --- | --- | --- | --- |
| Registro/login | Sí | Sí | Sí | Públicos; rol irrelevante. |
| Perfil propio, credenciales y logout | Sí | Sí | Sí | Solo cuenta autenticada. Reautenticación condicional según ficha. |
| Crear tablero y listar pertenencias | Sí | Sí | Sí | Cualquier sesión. El creador del nuevo tablero queda ADMIN. Inventario incluye archivados. |
| Renombrar tablero | Sí | No | No | Solo activo. |
| Archivar/restaurar tablero | Sí | No | No | A puede restaurar archivado; exige estado distinto. |
| Kanban, catálogo, responsables mínimos, WIP y detalle | Sí | Sí | Sí | Tablero y recursos activos. Sin correos ajenos. |
| Miembros con correo, alta, rol, retiro | Sí | No | No | Tablero activo. Creador protegido incluso con otro ADMIN. |
| Ver listas archivadas | Sí | Sí | No | Tablero activo; lectura sin tarjetas. |
| Crear y editar nombre/WIP de listas | Sí | No | No | Tablero activo; al editar, lista activa. Categoría de solo lectura. |
| Archivar/restaurar listas | Sí | No | No | Tablero activo. Objetivo archivado se admite solo al restaurar. |
| Crear tarjeta o cambiar título/descripción | Sí | Sí | No | Lista activa. Alta sujeta a WIP. |
| Retirar tarjeta, mover y editar selectores | Sí | No | No | Tarjeta activa con la excepción idempotente de retiro. Selectores abarcan prioridad, fecha, etiquetas y responsables. |
| Crear, editar y eliminar etiqueta de catálogo | Sí | No | No | Tablero activo. |
| Leer checklist y comentarios | Sí | Sí | Sí | Tarjeta activa. |
| Estructura de checklist e ítems: nombre, texto, altas/bajas | Sí | No | No | Checklist o tarjeta activos. |
| Campo completed de ítem y publicar comentario | Sí | Sí | No | Tarjeta activa, autor de sesión al publicar. |
| Historial y métricas | Sí | No | No | Tablero activo. El historial conserva referencias de tarjetas retiradas. |

Los recursos archivados se ocultan de la vista activa. Los hijos de tablero archivado no son editables ni consultables por sus rutas activas. Un recurso retirado no se expone en detalle. Deducir tablero desde relaciones del recurso, contrastar parámetros aportados, comprobar pertenencia y validar el destino antes de modificar. Si falla autorización, ninguna fila ni evento cambia.

## 6. Atomicidad, concurrencia e historial

### Orden de locks y alcance

Cada escritura de tablero usa PoolClient único, BEGIN, lock compartido de sesión y lock FOR UPDATE del tablero antes de comprobar rol, relaciones y estados definitivos. Resolver inicialmente el tablero desde el recurso con lectura parametrizada, y repetir la resolución al adquirir el lock. Si el recurso ya cambió de estado o desapareció, aplicar el error correspondiente. Bloquear listas en UUID ascendente solo si un flujo lo necesita, después tarjetas/dependencias. Toda escritura de ese agregado sigue el mismo orden, también retirada/archivo, límites, vínculos, altas y cambios de membresía. Transacciones cortas, sin esperar interacción humana. COMMIT previo a respuesta, ROLLBACK ante error y release en finally. Aplicar timeout de lock y reintentar 40001/40P01 hasta dos veces si el intento fue revertido y no tuvo efectos externos. Ante commit incierto no reejecutar; devolver 503 y reconciliar mediante lectura. Las lecturas agrupadas usan READ ONLY REPEATABLE READ a partir de una misma instantánea.

### WIP, orden y retirada

Contar tarjetas no archivadas y sin eliminada_en en la lista activa. Un alta o ingreso desde otra lista está prohibido si count≥limit. El límite es de admisión: bajar WIP y restaurar tablero/lista pueden dejar count>limit, sin perder tarjetas. Bloquear entradas al destino, permitir salidas y reorden interno. La lista archivada conserva su contenido y orden; su conteo reaparece al restaurar. El archivo no modifica los estados propios de las tarjetas.

Para mover, verificar sourceId contra tarjeta actual, destino activo del mismo tablero y, si se usa, ancla visible en destino. Soltar sobre la misma tarjeta dentro de su lista es 200 sin cambios, y lo mismo vale si el orden visible no cambia. Para un reorden real, ordenar filas no retiradas incluyendo archivadas por posición/id, quitar la tarjeta del origen lógico, insertarla antes del ancla o al final si null y reasignar posiciones consecutivas en cada lista afectada. Nunca reasignar la posición histórica de retiradas. Diferir uq_tarjetas_lista_posicion mientras se actualizan posiciones y validar antes de confirmar. Cuando un alta use max+1, tomar posiciones vigentes, incluir archivadas y excluir retiradas. Si la posición agotara INTEGER, devolver POSITION_LIMIT sin mutar. El trigger marca timestamps en filas que realmente cambian.

### Precondición de EP-25 y borradores

Calcular selectorsVersion a partir de SHA-256 de la codificación UTF-8 del JSON compacto de `[cardId,assigneeIdsOrdenados,labelIdsOrdenados,dueDate,priority]`, donde los arrays son UUID canónicos ascendentes, dueDate es YYYY-MM-DD o null y priority usa el valor de salida o null. No incluir whitespace extra. El token representa los datos que ese PUT reemplaza. En cualquier proyección Card se devuelve ese valor. El cliente captura la revisión al abrir el borrador y envía `If-Match: "<selectorsVersion>"`. No se usa updatedAt como versión. Comparar dentro de la transacción bajo lock contra la representación persistida actual, incluidas cascadas. Si falta If-Match, 428. Si no coincide, 412 con STALE_EDIT sin UPDATE ni evento. El cliente relee el detalle, conserva los valores locales y permite reaplicarlos mediante una confirmación del usuario. El refetch no actualiza automáticamente la revisión de un borrador abierto.

EP-05/18/22/27 reciben PATCH disperso: Angular envía solo campos cuyo valor canónico fue editado. Cambios de campos distintos no se pisan. Para dos cambios del mismo campo escalar se aplica el último commit autorizado. Los conjuntos de EP-25, que no se pueden combinar sin intención del usuario, tienen precondición obligatoria. Las mutaciones del catálogo mientras se editan selectores son independientes: al borrar una etiqueta, quitar su ID del borrador y, si cambió la representación persistida, mostrar el conflicto según la regla anterior.

### Eventos y cascadas

Crear evento en la misma transacción de cada mutación de tablero confirmada. Tomar el actor de la sesión y el nombre de usuarios observado al registrar el evento y guardarlo como snapshot. En el historial, errores y no-ops dejan filas y timestamps intactos. No copiar credenciales, tokens, fotos, correos ni cuerpo de comentario en detalle. El código de acción consume hasta 50 caracteres, detail es texto no blanco generado por servidor. cardId se incluye en acciones sobre tarjeta o seguimiento; en acciones generales de tablero va null. Las cascadas no generan evento redundante por cada fila hija.

| Operación | Valores action |
| --- | --- |
| EP-08/09/10 | BOARD_CREATED, BOARD_RENAMED, BOARD_ARCHIVED, BOARD_RESTORED |
| EP-13/14/15 | MEMBER_ADDED, MEMBER_ROLE_CHANGED, MEMBER_REMOVED |
| EP-17/18/19 | LIST_CREATED, LIST_UPDATED, LIST_ARCHIVED, LIST_RESTORED |
| EP-21/22/23/24 | CARD_CREATED, CARD_UPDATED, CARD_REMOVED, CARD_MOVED, CARD_REORDERED |
| EP-25/26/27/28 | SELECTORS_UPDATED, LABEL_CREATED, LABEL_UPDATED, LABEL_DELETED |
| EP-29/30/31 | CHECKLIST_CREATED, CHECKLIST_RENAMED, CHECKLIST_DELETED |
| EP-32/33/34/35 | ITEM_CREATED, ITEM_UPDATED, ITEM_COMPLETED, ITEM_REOPENED, ITEM_DELETED |
| EP-36 | COMMENT_CREATED |

Eliminar una membresía borra asignaciones y eliminar etiqueta borra vínculos. Capturar previamente las tarjetas afectadas bajo el lock del tablero y actualizar su timestamp con el trigger, incluidas filas retiradas vinculadas que cambian por la cascada. Eliminar checklist elimina sus ítems, no sus comentarios ni tarjeta. Retirar tarjeta deja historial y referencias existentes; la baja posterior de un miembro/etiqueta todavía puede quitar sus vínculos por integridad. Las demás referencias se conservan.

## 7. Catálogo y especificación por operación

Los accesos indican rol permitido, con las precondiciones comunes de secciones 2, 5 y 6. Las fichas incluyen caso de aceptación concreto para implementación. Los identificadores de pruebas Angular indican regresiones de referencia, sin convertirlas en pruebas del servicio. Las respuestas de muestra usan cuentas, identificadores y credenciales ficticios. Un token o revisión ilustrativos no son material reutilizable de autenticación o concurrencia.

| Ficha | Método y ruta relativa | Acceso | Éxito |
| --- | --- | --- | --- |
| EP-01 | `POST /auth/registro` | P | 201 User |
| EP-02 | `POST /auth/login` | P | 200 Login |
| EP-03 | `POST /auth/logout` | S | 204 |
| EP-04 | `GET /usuarios/me` | S | 200 User |
| EP-05 | `PATCH /usuarios/me` | S | 200 User |
| EP-06 | `PATCH /usuarios/me/password` | S | 204 |
| EP-07 | `GET /tableros` | S | 200 BoardSummary[] |
| EP-08 | `POST /tableros` | S | 201 BoardSummary |
| EP-09 | `PATCH /tableros/:boardId` | A | 200 BoardSummary |
| EP-10 | `PATCH /tableros/:boardId/archivo` | A | 200 BoardSummary |
| EP-11 | `GET /tableros/:boardId/kanban` | A/M/O | 200 Kanban |
| EP-12 | `GET /tableros/:boardId/miembros` | A | 200 Member[] |
| EP-13 | `POST /tableros/:boardId/miembros` | A | 201 Member |
| EP-14 | `PATCH /tableros/:boardId/miembros/:userId` | A | 200 Member |
| EP-15 | `DELETE /tableros/:boardId/miembros/:userId` | A | 204 |
| EP-16 | `GET /tableros/:boardId/listas/archivadas` | A/M | 200 List[] |
| EP-17 | `POST /tableros/:boardId/listas` | A | 201 List |
| EP-18 | `PATCH /listas/:listId` | A | 200 List |
| EP-19 | `PATCH /listas/:listId/archivo` | A | 200 List |
| EP-20 | `GET /tarjetas/:cardId` | A/M/O | 200 CardDetail |
| EP-21 | `POST /listas/:listId/tarjetas` | A/M | 201 Card |
| EP-22 | `PATCH /tarjetas/:cardId` | A/M | 200 Card |
| EP-23 | `DELETE /tarjetas/:cardId` | A | 204 |
| EP-24 | `PATCH /tarjetas/:cardId/mover` | A | 200 MoveResult |
| EP-25 | `PUT /tarjetas/:cardId/selectores` | A | 200 Card |
| EP-26 | `POST /tableros/:boardId/etiquetas` | A | 201 Label |
| EP-27 | `PATCH /etiquetas/:labelId` | A | 200 Label |
| EP-28 | `DELETE /etiquetas/:labelId` | A | 204 |
| EP-29 | `POST /tarjetas/:cardId/checklist` | A | 201 Checklist |
| EP-30 | `PATCH /checklists/:checklistId` | A | 200 Checklist |
| EP-31 | `DELETE /checklists/:checklistId` | A | 204 |
| EP-32 | `POST /checklists/:checklistId/items` | A | 201 Item |
| EP-33 | `PATCH /items/:itemId` | A | 200 Item |
| EP-34 | `PATCH /items/:itemId/estado` | A/M | 200 Item |
| EP-35 | `DELETE /items/:itemId` | A | 204 |
| EP-36 | `POST /tarjetas/:cardId/comentarios` | A/M | 201 Comment |
| EP-37 | `GET /tableros/:boardId/historial` | A | 200 Activity[] |
| EP-38 | `GET /tableros/:boardId/metricas` | A | 200 Metrics |

### EP-01 POST /auth/registro

**Acceso.** P. Sin parámetros de ruta.

**Entrada.** name:Nombre120, email:Email, password:ClaveNueva.

**Resultado.** 201 User. Errores específicos: 409 EMAIL_DUPLICATE. Se suman a los comunes aplicables.

**Comportamiento.** Normalizar correo y preparar hash antes de insertar. La unicidad se decide por uq_usuarios_correo. La respuesta representa al usuario creado con photo null y no emite credenciales de sesión.

**Correspondencia.** Angular: `Auth.submit`, `AuthMock.register`. Tablas: usuarios.

**Aceptación.** A03/A04. Dos registros simultáneos con correos equivalentes producen un 201 y un 409. Comprobar mínimo, correo inválido y ausencia de token.

```json
{
  "name": "Proyecto",
  "email": "ana@example.com",
  "password": "EjemploSeguro123"
}
```

### EP-02 POST /auth/login

**Acceso.** P. Sin parámetros de ruta.

**Entrada.** email:Email, password:ClaveActual.

**Resultado.** 200 Login. Errores específicos: 401 INVALID_CREDENTIALS. Se suman a los comunes aplicables.

**Comportamiento.** Verificar credencial con mensaje genérico. Insertar sesión bajo bloqueo de cuenta y cotejo de identidad/huella; firmar JWT después del commit. Devolver expiresIn en segundos y usuario consistente con la sesión.

**Correspondencia.** Angular: `Auth.submit`, `AuthMock.login`. Tablas: usuarios, sesiones nueva.

**Aceptación.** A04/V2-02. Probar éxito, correo inexistente y contraseña errónea con igual cuerpo/status, límite de intentos y login que se cruza con cambio de credencial.

```json
{
  "email": "ana@example.com",
  "password": "EjemploSeguro123"
}
```

### EP-03 POST /auth/logout

**Acceso.** S. Sin parámetros de ruta.

**Entrada.** Sin cuerpo.

**Resultado.** 204. Errores específicos: 401 UNAUTHENTICATED. Se suman a los comunes aplicables.

**Comportamiento.** Revocar el sid autenticado. Un token de firma válida y no expirado cuyo sid coincide con la fila ya revocada puede repetir 204 durante su vida original solo en esta operación. Ningún otro permiso se recupera. No tocar otras sesiones.

**Correspondencia.** Angular: `Boards.signOut`, `Kanban.signOut`, `AuthMock.signOut`. Tablas: sesiones nueva.

**Aceptación.** V2-01. Probar 204 sin cuerpo, segundo logout, uso posterior del bearer y timeout sin confirmación falsa.

### EP-04 GET /usuarios/me

**Acceso.** S. Sin parámetros de ruta.

**Entrada.** Sin cuerpo.

**Resultado.** 200 User. Aplican errores comunes de sección 2.

**Comportamiento.** Devuelve únicamente datos propios. No expone hash, sid ni fechas internas. El guard utiliza la misma identidad y vigencia.

**Correspondencia.** Angular: `requireDemoSession`, `Profile.open`, `AuthMock.user`. Tablas: usuarios, sesiones nueva.

**Aceptación.** A04/A07. Verificar 401 con token expirado o revocado y que la proyección no tenga datos de otra cuenta.

### EP-05 PATCH /usuarios/me

**Acceso.** S. Sin parámetros de ruta.

**Entrada.** name?:Nombre120, email?:Email, photo?:Foto nullable, currentPassword?:ClaveActual (condicional).

**Resultado.** 200 User. Errores específicos: 403 CURRENT_PASSWORD_INVALID, 409 EMAIL_DUPLICATE, 413 BODY_TOO_LARGE. Se suman a los comunes aplicables.

**Comportamiento.** Enviar al menos un atributo editable. La omisión conserva y photo null quita; name/email no aceptan null. currentPassword obligatorio si cambia el correo normalizado y rechazado si no cambia. Verificar el actual, conservar id, aplicar unicidad, bloquear cuenta y revocar todas las demás sesiones en el mismo commit. Un cambio de nombre/foto no invalida sesión.

**Correspondencia.** Angular: `Profile.saveProfile`, `Profile.choosePhoto`, `AuthMock.updateProfile`. Tablas: usuarios, sesiones nueva.

**Aceptación.** A07 más prueba de foto y campo condicional. Probar omitir foto, eliminarla, MIME falso, correo duplicado, reautenticación incorrecta con sesión todavía válida y dos ediciones de campos disjuntos.

```json
{
  "email": "ana.nueva@example.com",
  "currentPassword": "ClaveFicticia2026",
  "photo": null
}
```

### EP-06 PATCH /usuarios/me/password

**Acceso.** S. Sin parámetros de ruta.

**Entrada.** currentPassword:ClaveActual, newPassword:ClaveNueva, confirmPassword:ClaveNueva.

**Resultado.** 204. Errores específicos: 403 CURRENT_PASSWORD_INVALID. Se suman a los comunes aplicables.

**Comportamiento.** confirmPassword debe coincidir exactamente con newPassword. Verificar actual, calcular hash nuevo y aplicar cambio y revocación de todas las sesiones, incluida la usada, en una transacción. Una reautenticación inválida no cambia hash ni sesiones.

**Correspondencia.** Angular: `Profile.savePassword`, `AuthMock.changePassword`. Tablas: usuarios, sesiones nueva.

**Aceptación.** A07. Probar confirmación inválida 400, actual incorrecta 403, carrera contra login y 204 seguido de redirección explícita.

```json
{
  "currentPassword": "EjemploSeguro123",
  "newPassword": "OtraClaveSegura123",
  "confirmPassword": "OtraClaveSegura123"
}
```

### EP-07 GET /tableros

**Acceso.** S. Sin parámetros de ruta.

**Entrada.** Sin cuerpo.

**Resultado.** 200 BoardSummary[]. Aplican errores comunes de sección 2.

**Comportamiento.** Listar solo pertenencias del actor, incluidos archivados. Orden createdAt ascendente, id ascendente. Sin paginación ni truncamiento silencioso para el volumen del alcance inicial.

**Correspondencia.** Angular: `Boards.boards`, `BoardsMock.boards`. Tablas: tableros, miembros_tablero.

**Aceptación.** A05. Tableros ajenos ausentes; rol de cada tablero, archivados y arreglo vacío.

### EP-08 POST /tableros

**Acceso.** S. Sin parámetros de ruta.

**Entrada.** name:Nombre120.

**Resultado.** 201 BoardSummary. Aplican errores comunes de sección 2.

**Comportamiento.** Crear tablero vacío y membresía ADMIN del creador, incluir evento y confirmar FK diferible antes de responder. El seed y el estado inicial de demostración son ajenos a esta operación.

**Correspondencia.** Angular: `Boards.submit`, `BoardsMock.create`. Tablas: tableros, miembros_tablero, historial.

**Aceptación.** A05. Probar rollback si falla membresía o historial, creatorId correcto y tablero con listas vacías.

```json
{
  "name": "Proyecto"
}
```

### EP-09 PATCH /tableros/:boardId

**Acceso.** A. Ruta: `boardId` (UUID).

**Entrada.** name:Nombre120.

**Resultado.** 200 BoardSummary. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Solo ADMIN de tablero activo. Nombre canónico idéntico devuelve estado actual sin UPDATE ni evento. Devuelve el rol vigente del actor.

**Correspondencia.** Angular: `Boards.submit`, `BoardsMock.rename`. Tablas: tableros, miembros_tablero, historial.

**Aceptación.** A05. Renombrar como ADMIN activo, negar M/O y estado archivado y verificar no-op.

```json
{
  "name": "Proyecto"
}
```

### EP-10 PATCH /tableros/:boardId/archivo

**Acceso.** A. Ruta: `boardId` (UUID).

**Entrada.** archived:boolean.

**Resultado.** 200 BoardSummary. Errores específicos: 409 ALREADY_IN_STATE. Se suman a los comunes aplicables.

**Comportamiento.** Solo ADMIN del tablero objetivo, incluido archivado. Archivar o restaurar bandera sin cambiar hijos. La restauración permite datos sobreocupados y bloquea entradas nuevas según WIP. Estado repetido devuelve conflicto y no genera evento.

**Correspondencia.** Angular: `Boards.submit`, `BoardsMock.setArchived`. Tablas: tableros, miembros_tablero, historial.

**Aceptación.** A05/M01. Archivar, constatar pérdida de vista activa, restaurar sin perder orden y repetir el estado.

```json
{
  "archived": true
}
```

### EP-11 GET /tableros/:boardId/kanban

**Acceso.** A/M/O. Ruta: `boardId` (UUID).

**Entrada.** Sin cuerpo.

**Resultado.** 200 Kanban. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Instantánea activa, lista y tarjeta ordenadas por posición e id dentro de su lista. Incluye listas vacías, personas mínimas de todos los roles y catálogo completo. Wip por cada lista activa, independiente del filtro. No incluir tarjetas archivadas/retiradas ni correo de integrantes.

**Correspondencia.** Angular: `Kanban`, `BoardsMock.activeBoard`, `CardsMock.cardsFor`. Tablas: tableros, miembros_tablero, usuarios, listas, tarjetas, asignaciones, etiquetas, tarjetas_etiquetas.

**Aceptación.** A05/A11/A12. A/M/O leen; negar ajenos/ancestro archivado; retener lista vacía y WIP completo.

### EP-12 GET /tableros/:boardId/miembros

**Acceso.** A. Ruta: `boardId` (UUID).

**Entrada.** Sin cuerpo.

**Resultado.** 200 Member[]. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Solo ADMIN, lista con correo e isCreator derivado, orden fecha_ingreso,id_miembro ascendente. Sin perfiles, hashes ni fotos de otros miembros.

**Correspondencia.** Angular: `Members.open`, `BoardsMock.membersFor`. Tablas: tableros, miembros_tablero, usuarios.

**Aceptación.** A06/A12. Verificar correo solo en gestión A, creador y roles correctos; negar M/O.

### EP-13 POST /tableros/:boardId/miembros

**Acceso.** A. Ruta: `boardId` (UUID).

**Entrada.** email:Email, role:Role.

**Resultado.** 201 Member. Errores específicos: 404 NOT_FOUND, 409 MEMBER_DUPLICATE, 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Agregar cuenta ya registrada por correo normalizado. Autorizar antes de buscar correo. Unicidad por usuario/tablero. La respuesta incluye id de membresía y userId.

**Correspondencia.** Angular: `Members.addMember`, `BoardsMock.addMember`. Tablas: usuarios, miembros_tablero, historial.

**Aceptación.** A06. Cuenta ajena al sistema 404, alta válida y duplicado concurrente. Sin envío de invitación.

```json
{
  "email": "ana@example.com",
  "role": "MIEMBRO"
}
```

### EP-14 PATCH /tableros/:boardId/miembros/:userId

**Acceso.** A. Ruta: `boardId` (UUID), `userId` (UUID).

**Entrada.** role:Role.

**Resultado.** 200 Member. Errores específicos: 409 CREATOR_PROTECTED, 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Resolver por userId dentro de boardId. Rechazar cambio del creador incluso al mismo rol, conforme al mock. Para otros, mismo rol es no-op. La auto-degradación de otro ADMIN se confirma y la UI cierra gestión al reconciliar.

**Correspondencia.** Angular: `Members.updateRole`, `BoardsMock.changeMemberRole`. Tablas: miembros_tablero, tableros, usuarios, historial.

**Aceptación.** A06/A12. Proteger al creador aun con otro ADMIN; verificar distinguir userId de membership id y permiso nuevo en la siguiente petición.

```json
{
  "role": "MIEMBRO"
}
```

### EP-15 DELETE /tableros/:boardId/miembros/:userId

**Acceso.** A. Ruta: `boardId` (UUID), `userId` (UUID).

**Entrada.** Sin cuerpo.

**Resultado.** 204. Errores específicos: 409 CREATOR_PROTECTED, 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Resolver por userId del tablero, obtener tarjetas afectadas antes del DELETE, borrar membresía y asignaciones por FK, actualizar fechas de tarjeta y registrar evento juntas. Autorías permanecen. El auto-retiro confirma 204 y la siguiente lectura de tablero da 404.

**Correspondencia.** Angular: `Members.confirmRemoval`, `BoardsMock.removeMember`. Tablas: miembros_tablero, asignaciones, tarjetas, historial.

**Aceptación.** A06/A10/A12. Capturar y refrescar afectados, verificar creador y auto-retiro; una repetición da 404 sin otro evento.

### EP-16 GET /tableros/:boardId/listas/archivadas

**Acceso.** A/M. Ruta: `boardId` (UUID).

**Entrada.** Sin cuerpo.

**Resultado.** 200 List[]. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Solo listas archivadas de tablero activo ordenadas por posición/id, omitir tarjetas. A/M leen y O recibe 403.

**Correspondencia.** Angular: `Kanban.open`, `Kanban.archived`, `ListsMock.listsFor`. Tablas: listas, tableros, miembros_tablero.

**Aceptación.** A08/A12/M01. A/M ven listas archivadas sin hijos; O no; ningún acceso si el tablero está archivado.

### EP-17 POST /tableros/:boardId/listas

**Acceso.** A. Ruta: `boardId` (UUID).

**Entrada.** name:Nombre120, wipLimit:WipLimit.

**Resultado.** 201 List. Errores específicos: 409 ARCHIVED, 409 POSITION_LIMIT. Se suman a los comunes aplicables.

**Comportamiento.** Asignar max(posicion)+1 incluyendo archivadas bajo lock de tablero, iniciar desde cero y guardar category null. WipLimit puede ser null, sin campo de categoría editable.

**Correspondencia.** Angular: `Kanban.save`, `ListsMock.create`. Tablas: listas, tableros, historial.

**Aceptación.** A08. Probar null, 1, 2147483647, 0, fracción y dos altas concurrentes con posiciones distintas.

```json
{
  "name": "Proyecto",
  "wipLimit": 3
}
```

### EP-18 PATCH /listas/:listId

**Acceso.** A. Ruta: `listId` (UUID).

**Entrada.** name?:Nombre120, wipLimit?:WipLimit.

**Resultado.** 200 List. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Al menos un atributo. Aplicar ambos juntos si llegaron; omisión no descarta el otro. Solo lista y tablero activos. Permitir reducción bajo count conservando tarjetas y sin habilitar nuevas entradas. No-op si canónico igual.

**Correspondencia.** Angular: `Kanban.save`, `ListsMock.edit`. Tablas: listas, tarjetas, historial.

**Aceptación.** A08/A11. Reducir bajo ocupación, verificar count y available=0 y que se rechace una nueva tarjeta, pero se permita salida o reorden interno.

```json
{
  "wipLimit": 2
}
```

### EP-19 PATCH /listas/:listId/archivo

**Acceso.** A. Ruta: `listId` (UUID).

**Entrada.** archived:boolean.

**Resultado.** 200 List. Errores específicos: 409 ARCHIVED, 409 ALREADY_IN_STATE. Se suman a los comunes aplicables.

**Comportamiento.** Exigir tablero activo, admitir lista archivada como objetivo de restauración. Cambiar bandera sin modificar tarjetas u orden. Restaurar conserva sobreocupación; capacidad 0 bloquea alta/ingreso. Actualizar instantánea activa y vista de archivadas.

**Correspondencia.** Angular: `Kanban.save`, `Kanban.restore`, `ListsMock.setArchived`. Tablas: listas, tarjetas, historial.

**Aceptación.** A08/M01. Archivo y restauración conservan hijos, WIP y orden. Probar repetición y negativa a Miembro.

```json
{
  "archived": true
}
```

### EP-20 GET /tarjetas/:cardId

**Acceso.** A/M/O. Ruta: `cardId` (UUID).

**Entrada.** Sin cuerpo.

**Resultado.** 200 CardDetail. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Tarjeta y ancestros activos y no retirada. Incluir checklist ordenado por posición/id o null y comentarios por createdAt/id ascendente. Resolver nombre actual de autor aunque ya no sea miembro, sin correo. La revisión de selectores queda en Card.

**Correspondencia.** Angular: `CardDialog.open`, `CardActivityMock.checklist`, `CardActivityMock.commentsFor`. Tablas: tarjetas, listas, asignaciones, tarjetas_etiquetas, checklists, items_checklist, comentarios, usuarios.

**Aceptación.** A09/A10/A12. Probar autor retirado, tarjeta retirada 404, checklist ausente y observador lector.

### EP-21 POST /listas/:listId/tarjetas

**Acceso.** A/M. Ruta: `listId` (UUID).

**Entrada.** title:Título, description:TextoNullable.

**Resultado.** 201 Card. Errores específicos: 409 WIP_FULL, 409 ARCHIVED, 409 POSITION_LIMIT. Se suman a los comunes aplicables.

**Comportamiento.** A/M en lista activa. Contar y validar WIP bajo lock, append de posición libre, fecha/prioridad null, asignaciones y etiquetas vacías. Definir timestamps en servidor y emitir evento con cardId.

**Correspondencia.** Angular: `CardDialog.submit`, `CardsMock.create`. Tablas: tarjetas, listas, historial.

**Aceptación.** A09/A11. Dos conexiones por último cupo, una sola admisión. Verificar lista llena, título inválido y respuesta lista para insertar en Kanban.

```json
{
  "title": "Implementar API",
  "description": "Descripción de ejemplo"
}
```

### EP-22 PATCH /tarjetas/:cardId

**Acceso.** A/M. Ruta: `cardId` (UUID).

**Entrada.** title?:Título, description?:TextoNullable.

**Resultado.** 200 Card. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Al menos un atributo de texto, enviar solo campos realmente cambiados en la UI; omisión conserva. No se aceptan selectores. Igual valor devuelve estado sin evento, conservar enlaces y revisión de selectores.

**Correspondencia.** Angular: `CardDialog.submit`, `CardsMock.edit`. Tablas: tarjetas, historial.

**Aceptación.** A09/A12. M cambia texto, se rechaza inyección de priority y dos parches disjuntos conservan ambos cambios.

```json
{
  "description": null
}
```

### EP-23 DELETE /tarjetas/:cardId

**Acceso.** A. Ruta: `cardId` (UUID).

**Entrada.** Sin cuerpo.

**Resultado.** 204. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Escribir eliminada_en conservando FK, vínculos, historial y posición histórica. Liberar ocupación y posición efectiva. Para una tarjeta ya retirada del mismo tablero activo por ADMIN, devolver 204 sin nuevo evento. Ajena o inexistente da 404.

**Correspondencia.** Angular: `CardDialog.submit`, `CardsMock.remove`. Tablas: tarjetas, historial.

**Aceptación.** A13. Verificar liberación de cupo/posición, referencias intactas, reintento idempotente y ausencia de filas retiradas en detalle/Kanban.

### EP-24 PATCH /tarjetas/:cardId/mover

**Acceso.** A. Ruta: `cardId` (UUID).

**Entrada.** sourceId:UUID, destinationId:UUID, beforeId:UUID nullable.

**Resultado.** 200 MoveResult. Errores específicos: 409 STALE_SOURCE, 409 STALE_ANCHOR, 409 WIP_FULL, 409 ARCHIVED, 409 POSITION_LIMIT. Se suman a los comunes aplicables.

**Comportamiento.** Resolver tarjeta y tablero desde servidor, verificar origen actual y destino autorizado. Si origen=destino y beforeId=cardId devolver instantánea actual sin cambio. Una autoancla cruzada da 409 STALE_ANCHOR. null significa final; conservar relativo de los demás. Si cambia el orden, devolver las listas implicadas completas, incluso vacías, y sus Wip; registrar tarjeta movida o reordenada.

**Correspondencia.** Angular: `Kanban.drop`, `Kanban.submitMove`, `CardsMock.move`. Tablas: tarjetas, listas, historial.

**Aceptación.** A11/A12. Soltar sobre sí misma, mover a lista llena, reordenar dentro de lista llena, rechazar origen/ancla obsoletos y destino ajeno, y preservar el origen vacío.

```json
{
  "sourceId": "00000003-0000-4000-8000-000000000003",
  "destinationId": "00000003-0000-4000-8000-000000000003",
  "beforeId": "00000004-0000-4000-8000-000000000004"
}
```

### EP-25 PUT /tarjetas/:cardId/selectores

**Acceso.** A. Ruta: `cardId` (UUID).

**Entrada.** assigneeIds:UUID[], labelIds:UUID[], dueDate:Fecha nullable, priority:Priority nullable. If-Match obligatorio según la revisión capturada en sección 6.

**Resultado.** 200 Card. Errores específicos: 400 INVALID_RELATION, 409 INVALID_RELATION, 409 ARCHIVED, 412 STALE_EDIT, 428 PRECONDITION_REQUIRED. Se suman a los comunes aplicables.

**Comportamiento.** Exige If-Match con la revisión capturada al abrir borrador. Comparar bajo lock; si no coincide no cambia filas y exige releer. Validar IDs únicos, de tablero y vigentes. Reemplazar sets, fecha y prioridad atómicamente. Arrays [] limpian vínculos; null limpia valor escalar. Set canónicamente igual es no-op.

**Correspondencia.** Angular: `CardDialog.applySelectors`, `CardsMock.updateSelectors`. Tablas: tarjetas, asignaciones, tarjetas_etiquetas, miembros_tablero, etiquetas, historial.

**Aceptación.** A10/A12. Dos administradores abren revisión común, uno confirma, el otro recibe 412 y conserva borrador. Probar duplicados, retiro/cascada concurrente, revisión ausente y no-op.

```json
{
  "assigneeIds": [
    "00000005-0000-4000-8000-000000000005"
  ],
  "labelIds": [
    "00000006-0000-4000-8000-000000000006"
  ],
  "dueDate": "2026-12-15",
  "priority": "Alta"
}
```

### EP-26 POST /tableros/:boardId/etiquetas

**Acceso.** A. Ruta: `boardId` (UUID).

**Entrada.** name:Nombre80, color:Color.

**Resultado.** 201 Label. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Catálogo activo de ADMIN. Normalizar color hexadecimal a mayúsculas. Alta no se fusiona con asociaciones del borrador. Nombres repetidos se permiten igual que esquema y mock.

**Correspondencia.** Angular: `CardLabels.save`, `LabelsMock.create`. Tablas: etiquetas, historial.

**Aceptación.** A10. Crear etiqueta y verificar que exista en catálogo sin cambiar enlaces de la tarjeta.

```json
{
  "name": "Proyecto",
  "color": "#8CA9F8"
}
```

### EP-27 PATCH /etiquetas/:labelId

**Acceso.** A. Ruta: `labelId` (UUID).

**Entrada.** name?:Nombre80, color?:Color.

**Resultado.** 200 Label. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Al menos un atributo editable. Omisión conserva; no aceptar null. Modificar catálogo, recuperar colores y nombres por id. No-op si ambos valores canónicos coinciden.

**Correspondencia.** Angular: `CardLabels.save`, `LabelsMock.edit`. Tablas: etiquetas, historial.

**Aceptación.** A10. Editar solo color, comprobar nombre y vínculos intactos, validar hex.

```json
{
  "color": "#8CA9F8"
}
```

### EP-28 DELETE /etiquetas/:labelId

**Acceso.** A. Ruta: `labelId` (UUID).

**Entrada.** Sin cuerpo.

**Resultado.** 204. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Capturar IDs de tarjetas afectadas antes de que desaparezcan los vínculos, borrar etiqueta y asociaciones, actualizar timestamps de filas afectadas y registrar evento en el mismo commit. Refrescar catálogo y cambiar solo la selección obsoleta del borrador local.

**Correspondencia.** Angular: `CardLabels.confirmDeletion`, `LabelsMock.remove`. Tablas: etiquetas, tarjetas_etiquetas, tarjetas, historial.

**Aceptación.** A10/A13. DELETE de etiqueta con vínculos activos o retirados, checklist/tarjetas permanecen; repetir da 404.

### EP-29 POST /tarjetas/:cardId/checklist

**Acceso.** A. Ruta: `cardId` (UUID).

**Entrada.** name:Nombre120.

**Resultado.** 201 Checklist. Errores específicos: 409 CHECKLIST_EXISTS, 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Crear único checklist en tarjeta activa. Responder ítems vacíos. Validar restricción única en DB incluso si otro cliente abrió el mismo diálogo.

**Correspondencia.** Angular: `CardActivity.saveChecklist`, `CardActivityMock.createChecklist`. Tablas: checklists, historial.

**Aceptación.** A10/A12. Dos altas simultáneas, solo una 201 y otra 409.

```json
{
  "name": "Proyecto"
}
```

### EP-30 PATCH /checklists/:checklistId

**Acceso.** A. Ruta: `checklistId` (UUID).

**Entrada.** name:Nombre120.

**Resultado.** 200 Checklist. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Renombrar con ítems intactos en orden posición/id, sin evento si es igual.

**Correspondencia.** Angular: `CardActivity.saveChecklist`, `CardActivityMock.renameChecklist`. Tablas: checklists, items_checklist, historial.

**Aceptación.** A10. Cambiar nombre y preservar completados y orden; repetir mismo nombre sin evento.

```json
{
  "name": "Proyecto"
}
```

### EP-31 DELETE /checklists/:checklistId

**Acceso.** A. Ruta: `checklistId` (UUID).

**Entrada.** Sin cuerpo.

**Resultado.** 204. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Eliminar checklist e ítems en cascada; tarjeta y comentarios permanecen. Evento en tarjeta y refetch o limpieza local. Si se repite, 404 sin nuevo evento.

**Correspondencia.** Angular: `CardActivity.confirmRemoval`, `CardActivityMock.removeChecklist`. Tablas: checklists, items_checklist, historial.

**Aceptación.** A10. Borrar estructura confirmada y comprobar ausencia/null de checklist en EP-20.

### EP-32 POST /checklists/:checklistId/items

**Acceso.** A. Ruta: `checklistId` (UUID).

**Entrada.** description:TextoRequerido.

**Resultado.** 201 Item. Errores específicos: 409 ARCHIVED, 409 POSITION_LIMIT. Se suman a los comunes aplicables.

**Comportamiento.** Posición final bajo lock y valor completed false. Conservar ítems restantes. Registrar el alta.

**Correspondencia.** Angular: `CardActivity.saveItem`, `CardActivityMock.addItem`. Tablas: checklists, items_checklist, historial.

**Aceptación.** A10. Agregar ítem válido, validar descripción en blanco, comprobar incompleto, progreso y orden.

```json
{
  "description": "Descripción de ejemplo"
}
```

### EP-33 PATCH /items/:itemId

**Acceso.** A. Ruta: `itemId` (UUID).

**Entrada.** description:TextoRequerido.

**Resultado.** 200 Item. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Actualizar únicamente descripción, sin modificar estado ni orden. No-op si el texto canónico coincide.

**Correspondencia.** Angular: `CardActivity.saveItem`, `CardActivityMock.editItem`. Tablas: items_checklist, historial.

**Aceptación.** A10/A12. Rechazar Miembro en texto y no permitir completed en la entrada.

```json
{
  "description": "Descripción de ejemplo"
}
```

### EP-34 PATCH /items/:itemId/estado

**Acceso.** A/M. Ruta: `itemId` (UUID).

**Entrada.** completed:boolean.

**Resultado.** 200 Item. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** ADMIN y MIEMBRO, booleano estricto. Cambiar solo estado y emitir ITEM_COMPLETED o ITEM_REOPENED cuando corresponda. Ante fallo Angular restaura el checkbox.

**Correspondencia.** Angular: `CardActivity.toggle`, `CardActivityMock.setCompleted`. Tablas: items_checklist, historial.

**Aceptación.** A10/A12. Marcar, desmarcar, repetir mismo valor y rechazar la cadena true.

```json
{
  "completed": true
}
```

### EP-35 DELETE /items/:itemId

**Acceso.** A. Ruta: `itemId` (UUID).

**Entrada.** Sin cuerpo.

**Resultado.** 204. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Borrar ítem con confirmación, conservar orden relativo y huecos válidos en SQL. Refrescar progreso; reintento con ítem inexistente da 404.

**Correspondencia.** Angular: `CardActivity.confirmRemoval`, `CardActivityMock.removeItem`. Tablas: items_checklist, historial.

**Aceptación.** A10. Quitar ítem y comprobar orden/estado restantes y evento.

### EP-36 POST /tarjetas/:cardId/comentarios

**Acceso.** A/M. Ruta: `cardId` (UUID).

**Entrada.** content:TextoRequerido.

**Resultado.** 201 Comment. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Autor de sesión, texto recortado no blanco y fecha del servidor. Devuelve autor sin correo. Comentario e historial se confirman juntos; detalle de evento no copia el texto sensible del comentario.

**Correspondencia.** Angular: `CardActivity.publish`, `CardActivityMock.publish`. Tablas: comentarios, usuarios, historial.

**Aceptación.** A10/A12. A/M publican, O puede leer pero no publicar; rechazar authorId enviado por cliente.

```json
{
  "content": "Avance registrado"
}
```

### EP-37 GET /tableros/:boardId/historial

**Acceso.** A. Ruta: `boardId` (UUID).

**Entrada.** Sin cuerpo.

**Resultado.** 200 Activity[]. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Solo ADMIN de tablero activo. Incluye eventos de tarjetas retiradas, orden createdAt/id descendente. actorName histórico para nuevas filas y null si no comprobable para antiguas. Sin escritura pública de historial.

**Correspondencia.** Angular: `BoardHistory.open`, `BoardsMock.historyFor`, `HistoryMock.record`. Tablas: historial, usuarios.

**Aceptación.** A13. Verificar cambio de nombre posterior, actor antiguo desconocido e imposibilidad de UPDATE/DELETE para rol app.

### EP-38 GET /tableros/:boardId/metricas

**Acceso.** A. Ruta: `boardId` (UUID).

**Entrada.** Sin cuerpo.

**Resultado.** 200 Metrics. Errores específicos: 409 ARCHIVED. Se suman a los comunes aplicables.

**Comportamiento.** Solo ADMIN. Contar tarjetas activas de listas activas, incluso filas vacías. Relative=100×count/máximo con 0 si el máximo es 0; no es WIP. completed e inProgress son null en esta versión.

**Correspondencia.** Angular: `BoardMetrics.open`, `BoardMetricsMock.forBoard`, `calculateBoardMetrics`. Tablas: listas, tarjetas.

**Aceptación.** M01. Comparar con vista filtrada, archivar lista/retirar tarjeta y verificar total, filas 0 y acceso M/O denegado.

## 8. Ejemplos de respuestas y errores

Los DTO son objetos JSON, excepto los arrays indicados en las fichas. Un 200 de listado envuelve las representaciones ejemplificadas en un arreglo. Una respuesta de alta de checklist lleva items [], y una de alta de tarjeta lleva enlaces [], priority null y dueAt null. El ejemplo MoveResult muestra una sola lista porque el movimiento ocurre dentro de ella. El JWT es ilustrativo.

### Ejemplo User

```json
{
  "id": "00000001-0000-4000-8000-000000000001",
  "name": "Ana",
  "email": "ana@example.com",
  "photo": null
}
```

### Ejemplo Login

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJlamVtcGxvIn0.ZmlybWEtZmljdGljaWE",
  "expiresIn": 3600,
  "user": {
    "id": "00000001-0000-4000-8000-000000000001",
    "name": "Ana",
    "email": "ana@example.com",
    "photo": null
  }
}
```

### Ejemplo BoardSummary

```json
{
  "id": "00000002-0000-4000-8000-000000000002",
  "creatorId": "00000001-0000-4000-8000-000000000001",
  "name": "Proyecto",
  "createdAt": "2026-12-08T15:30:00.000Z",
  "archived": false,
  "role": "ADMIN"
}
```

### Ejemplo Member

```json
{
  "id": "00000005-0000-4000-8000-000000000005",
  "userId": "00000001-0000-4000-8000-000000000001",
  "name": "Ana",
  "boardId": "00000002-0000-4000-8000-000000000002",
  "role": "ADMIN",
  "email": "ana@example.com",
  "isCreator": true
}
```

### Ejemplo Person

```json
{
  "id": "00000005-0000-4000-8000-000000000005",
  "userId": "00000001-0000-4000-8000-000000000001",
  "name": "Ana"
}
```

### Ejemplo List

```json
{
  "id": "00000003-0000-4000-8000-000000000003",
  "boardId": "00000002-0000-4000-8000-000000000002",
  "name": "En curso",
  "position": 0,
  "archived": false,
  "wipLimit": 3,
  "category": null
}
```

### Ejemplo Card

```json
{
  "id": "00000004-0000-4000-8000-000000000004",
  "listId": "00000003-0000-4000-8000-000000000003",
  "title": "Implementar API",
  "description": null,
  "createdAt": "2026-12-08T15:30:00.000Z",
  "updatedAt": "2026-12-08T15:30:00.000Z",
  "dueAt": "2026-12-15T00:00:00.000Z",
  "position": 0,
  "archived": false,
  "priority": "Alta",
  "assigneeIds": [
    "00000005-0000-4000-8000-000000000005"
  ],
  "labelIds": [
    "00000006-0000-4000-8000-000000000006"
  ],
  "selectorsVersion": "d74cab6fc1b9b8a77c3bd7da910ebbaa573e87d3bbf57b14392d00bda65160a1"
}
```

### Ejemplo Label

```json
{
  "id": "00000006-0000-4000-8000-000000000006",
  "boardId": "00000002-0000-4000-8000-000000000002",
  "name": "Prioritaria",
  "color": "#8CA9F8"
}
```

### Ejemplo Item

```json
{
  "id": "00000008-0000-4000-8000-000000000008",
  "checklistId": "00000007-0000-4000-8000-000000000007",
  "description": "Validar API",
  "completed": false
}
```

### Ejemplo Checklist

```json
{
  "id": "00000007-0000-4000-8000-000000000007",
  "cardId": "00000004-0000-4000-8000-000000000004",
  "name": "Entrega",
  "items": [
    {
      "id": "00000008-0000-4000-8000-000000000008",
      "checklistId": "00000007-0000-4000-8000-000000000007",
      "description": "Validar API",
      "completed": false
    }
  ]
}
```

### Ejemplo Comment

```json
{
  "id": "00000009-0000-4000-8000-000000000009",
  "cardId": "00000004-0000-4000-8000-000000000004",
  "authorId": "00000001-0000-4000-8000-000000000001",
  "content": "Avance registrado",
  "createdAt": "2026-12-08T15:30:00.000Z",
  "authorName": "Ana"
}
```

### Ejemplo Activity

```json
{
  "id": "00000010-0000-4000-8000-000000000010",
  "boardId": "00000002-0000-4000-8000-000000000002",
  "cardId": "00000004-0000-4000-8000-000000000004",
  "actorId": "00000001-0000-4000-8000-000000000001",
  "actorName": "Ana",
  "action": "CARD_CREATED",
  "detail": "Creó la tarjeta",
  "createdAt": "2026-12-08T15:30:00.000Z"
}
```

### Ejemplo Wip

```json
{
  "listId": "00000003-0000-4000-8000-000000000003",
  "limit": 3,
  "activeCount": 1,
  "available": 2,
  "full": false
}
```

### Ejemplo Kanban

```json
{
  "board": {
    "id": "00000002-0000-4000-8000-000000000002",
    "creatorId": "00000001-0000-4000-8000-000000000001",
    "name": "Proyecto",
    "createdAt": "2026-12-08T15:30:00.000Z",
    "archived": false,
    "role": "ADMIN"
  },
  "lists": [
    {
      "id": "00000003-0000-4000-8000-000000000003",
      "boardId": "00000002-0000-4000-8000-000000000002",
      "name": "En curso",
      "position": 0,
      "archived": false,
      "wipLimit": 3,
      "category": null
    }
  ],
  "cards": [
    {
      "id": "00000004-0000-4000-8000-000000000004",
      "listId": "00000003-0000-4000-8000-000000000003",
      "title": "Implementar API",
      "description": null,
      "createdAt": "2026-12-08T15:30:00.000Z",
      "updatedAt": "2026-12-08T15:30:00.000Z",
      "dueAt": "2026-12-15T00:00:00.000Z",
      "position": 0,
      "archived": false,
      "priority": "Alta",
      "assigneeIds": [
        "00000005-0000-4000-8000-000000000005"
      ],
      "labelIds": [
        "00000006-0000-4000-8000-000000000006"
      ],
      "selectorsVersion": "d74cab6fc1b9b8a77c3bd7da910ebbaa573e87d3bbf57b14392d00bda65160a1"
    }
  ],
  "people": [
    {
      "id": "00000005-0000-4000-8000-000000000005",
      "userId": "00000001-0000-4000-8000-000000000001",
      "name": "Ana"
    }
  ],
  "labels": [
    {
      "id": "00000006-0000-4000-8000-000000000006",
      "boardId": "00000002-0000-4000-8000-000000000002",
      "name": "Prioritaria",
      "color": "#8CA9F8"
    }
  ],
  "wip": [
    {
      "listId": "00000003-0000-4000-8000-000000000003",
      "limit": 3,
      "activeCount": 1,
      "available": 2,
      "full": false
    }
  ]
}
```

### Ejemplo CardDetail

```json
{
  "card": {
    "id": "00000004-0000-4000-8000-000000000004",
    "listId": "00000003-0000-4000-8000-000000000003",
    "title": "Implementar API",
    "description": null,
    "createdAt": "2026-12-08T15:30:00.000Z",
    "updatedAt": "2026-12-08T15:30:00.000Z",
    "dueAt": "2026-12-15T00:00:00.000Z",
    "position": 0,
    "archived": false,
    "priority": "Alta",
    "assigneeIds": [
      "00000005-0000-4000-8000-000000000005"
    ],
    "labelIds": [
      "00000006-0000-4000-8000-000000000006"
    ],
    "selectorsVersion": "d74cab6fc1b9b8a77c3bd7da910ebbaa573e87d3bbf57b14392d00bda65160a1"
  },
  "checklist": {
    "id": "00000007-0000-4000-8000-000000000007",
    "cardId": "00000004-0000-4000-8000-000000000004",
    "name": "Entrega",
    "items": [
      {
        "id": "00000008-0000-4000-8000-000000000008",
        "checklistId": "00000007-0000-4000-8000-000000000007",
        "description": "Validar API",
        "completed": false
      }
    ]
  },
  "comments": [
    {
      "id": "00000009-0000-4000-8000-000000000009",
      "cardId": "00000004-0000-4000-8000-000000000004",
      "authorId": "00000001-0000-4000-8000-000000000001",
      "content": "Avance registrado",
      "createdAt": "2026-12-08T15:30:00.000Z",
      "authorName": "Ana"
    }
  ]
}
```

### Ejemplo MoveResult

```json
{
  "lists": [
    {
      "listId": "00000003-0000-4000-8000-000000000003",
      "cards": [
        {
          "id": "00000004-0000-4000-8000-000000000004",
          "listId": "00000003-0000-4000-8000-000000000003",
          "title": "Implementar API",
          "description": null,
          "createdAt": "2026-12-08T15:30:00.000Z",
          "updatedAt": "2026-12-08T15:30:00.000Z",
          "dueAt": "2026-12-15T00:00:00.000Z",
          "position": 0,
          "archived": false,
          "priority": "Alta",
          "assigneeIds": [
            "00000005-0000-4000-8000-000000000005"
          ],
          "labelIds": [
            "00000006-0000-4000-8000-000000000006"
          ],
          "selectorsVersion": "d74cab6fc1b9b8a77c3bd7da910ebbaa573e87d3bbf57b14392d00bda65160a1"
        }
      ],
      "wip": {
        "listId": "00000003-0000-4000-8000-000000000003",
        "limit": 3,
        "activeCount": 1,
        "available": 2,
        "full": false
      }
    }
  ]
}
```

### Ejemplo Metrics

```json
{
  "total": 1,
  "rows": [
    {
      "id": "00000003-0000-4000-8000-000000000003",
      "name": "En curso",
      "count": 1,
      "relative": 100
    }
  ],
  "completed": null,
  "inProgress": null
}
```

### Conflicto de edición

Ejemplo de cabecera de EP-25 para la Card mostrada: `If-Match: "d74cab6fc1b9b8a77c3bd7da910ebbaa573e87d3bbf57b14392d00bda65160a1"`. En un PUT con versión obsoleta, devolver 412.

```json
{"code":"STALE_EDIT","message":"Los selectores cambiaron. Revisa la versión actual antes de guardar."}
```

## 9. Persistencia y migraciones

Conservar las 12 tablas base y sus IDs. Fecha de día, enum de prioridad, archivo, retiro, WIP, categoría y Data URL se apoyan en las columnas vigentes. Mapear SQL snake_case a camelCase. Los aliases y conversiones son responsabilidad del servicio. Nunca entregar `SELECT *` de usuarios ni campos de protocolo interno.

| Tablas | Función |
| --- | --- |
| usuarios | Registro, perfil, hash, foto y resolución de nombre actual. Correo único case-insensitive. |
| tableros y miembros_tablero | Inventario, rol, protección del creador, permisos por ámbito y datos de directorio. |
| listas y tarjetas | Posición, archivo, WIP, categoría, retiro, título, descripción, fecha y prioridad. |
| etiquetas y tarjetas_etiquetas | Catálogo y pertenencia referencial de etiquetas. |
| asignaciones | Vínculos por id_miembro y tarjeta, ambos del mismo ámbito. |
| checklists e items_checklist | Una estructura por tarjeta, ítems ordenados y booleano completado. |
| comentarios | Autor de usuario y fecha, resolución del nombre perceptible al leer. |
| historial | Acciones append-only, snapshot del autor y tarjeta opcional. |

| Migración | Requisitos de implementación |
| --- | --- |
| M01 Sesiones | Crear sesiones. id_sesion UUID PK con default gen_random_uuid(), id_usuario UUID NOT NULL con FK usuarios y ON DELETE NO ACTION, creada_en TIMESTAMPTZ NOT NULL, expira_en TIMESTAMPTZ NOT NULL, revocada_en TIMESTAMPTZ nullable. CHECK expira_en>creada_en y revocada_en null o ≥creada_en. Índice id_usuario. Crear y expirar desde el servicio con marcas tomadas del mismo reloj. El rol de mantenimiento elimina filas expiradas después de su ventana de reintento, sin necesidad de servicio adicional. |
| M02 Nombre histórico | Agregar actor_nombre VARCHAR(120) nullable a historial. Conservar null en filas legadas sin snapshot comprobable. Agregar CHECK de actor_nombre no null y no blanco para filas nuevas con NOT VALID, manteniendo las anteriores intactas. EP-37 proyecta null legado y Angular muestra «Nombre histórico no disponible». Guardar snapshot en cada evento nuevo. |
| Privilegios | Aplicar con rol migrador diferente de taskcardflow_app. Rol app con acceso mínimo para el catálogo, sesiones SELECT/INSERT/UPDATE e historial SELECT/INSERT sin UPDATE/DELETE/TRUNCATE directo, heredado ni por propiedad. Confirmar políticas efectivas, publicación de tablas y ausencia de acceso indebido por Data API. La limpieza de expiradas usa rol de mantenimiento. |

No ejecutar schema.sql o seed.sql sobre una base existente. Probar cada migración en un clon aislado, respaldar antes de aplicar y verificar después con verify.sql, actualizado posteriormente para reconocer la ampliación de esquema. Los scripts actuales representan la base de referencia. examples.sql y tests.sql aportan casos de FK, checks y orden, pero no prueban concurrencia de la API ni revocaciones. No se requieren migraciones adicionales para control de versión de selectores, fotos, prioridades o métricas.

## 10. Integración, aceptación y trazabilidad de 69 unidades

Angular sustituye mocks por servicios HTTP. HttpClient agrega Bearer solo al origen de API. Conservar signals como estado de recurso y controles de carga/error; clasificar errores por código. Implementar caché de vista únicamente en memoria y usar generación de sesión, tablero, recurso y solicitud para descartar respuestas obsoletas. Tras una escritura confirmada, invalidar lecturas previas del mismo ámbito y aceptar solo respuestas de la nueva generación. Con polling de 30 s solo en pantalla activa y actualización al recuperar foco, evitar solapes y suspender al salir, ocultar documento o cerrar sesión. Nunca sobrescribir un borrador activo por polling. En 412 conservarlo, releer y solicitar reaplicar. Tras un timeout de escritura, consultar estado antes de repetir.

Adaptar Kanban cards[] a Map por lista, mantener filas vacías y usar WIP independiente de filtros. Refrescar inventario y vista tras cambios de archivo o acceso, y directorios/catálogo/wip y tarjeta afectada tras cascadas. Después de 404/403 de hijo, comprobar acceso al tablero antes de redirigir. Perfil agrega contraseña actual condicional, no cambia su flujo de vista previa. Cambio de contraseña 204 y expiración dirigen a login. Los formularios conservan foco, mensajes y borradores cuando reautenticar falla. Búsqueda local usa título y descripción normalizados, OR intracategoría y AND entre categorías. Vencimiento relativo usa hoy del navegador. Filtros no alteran WIP ni métricas.

| Unidad | Función | Clase | Ficha o ámbito | Comprobación de cobertura |
| --- | --- | --- | --- | --- |
| F01 | Registro | P | EP-01 | Registrar con identidad validada, unicidad bajo concurrencia y sin abrir sesión. |
| F02 | Ingreso | C | EP-02 | Crear sesión vigente en transacción y devolver identidad; descartar intentos viejos. |
| F03 | Salir | C | EP-03 | Revocar sid, confirmar 204 y limpiar estado local sin aceptar respuestas tardías. |
| F04 | Guard y estado de cuenta | C | EP-04 | Hidratar usuario del bearer y rechazar sesión inválida. |
| F05 | Feedback y cancelación de auth | L | Local | Mantener foco y mensajes; 401 del formulario no desencadena cierre global. |
| F06 | Abrir perfil y mostrar cuenta | C | EP-04 | Usar perfil propio de User, sin exigir identidad de un tablero. |
| F07 | Seleccionar y previsualizar foto | L | Local | Previsualizar localmente; EP-05 valida bytes y tamaño al guardar. |
| F08 | Guardar nombre, correo y foto | P | EP-05 | PATCH disperso, foto nullable, credencial actual solo si cambia correo; conserva UUID. |
| F09 | Abrir, cancelar y limpiar contraseña/perfil | L | Local | Cancelar diálogo y borradores; abortar interfaz no equivale a revertir servidor. |
| F10 | Cambiar contraseña | P | EP-06 | Guardar hash y revocar en el mismo commit. Relogin explícito tras 204. |
| F11 | Inventario de tableros propios | C | EP-07 | Inventario por membresía, incluyendo archive/rol/creador. |
| F12 | Cambiar vista/seleccionar tablero | L | Local | Cambiar selección/vista sin mutación; enlace de activo a Kanban. |
| F13 | Abrir y cancelar diálogo | L | Local | Preparar, enfocar y cancelar diálogo sin mutación. |
| F14 | Crear tablero | P | EP-08 | Alta atómica de tablero vacío, membresía ADMIN y evento. |
| F15 | Renombrar tablero | P | EP-09 | Nombre canónico, activo y no-op cuando igual. |
| F16 | Archivar tablero | P | EP-10 | Archivar bandera y conservar hijos, invalidar vista activa. |
| F17 | Restaurar tablero | P | EP-10 | Restaurar bandera sin reescribir hijos y mantener política WIP. |
| F18 | Entrar y reaccionar a pérdida de acceso | C | EP-11 | Validar acceso activo; volver al inventario solo si se confirma pérdida de tablero. |
| F19 | Inicialización demo | D | Demo / excluido | Datos demo inicializados localmente, seed separado del alta. |
| F20 | Consultar lista de gestión | C | EP-12 | Member con correo e isCreator para ADMIN. |
| F21 | Consultar directorio de tarjetas/filtros | C | EP-11 | Person por membresía sin correo; A/M/O activos. |
| F22 | Incorporar por correo | P | EP-13 | Alta por correo existente y rol válido con respuesta Member. |
| F23 | Preparar cambio o retiro; cancelar | L | Local | Controles de rol y retiro, excluye creador y conserva cancelación. |
| F24 | Cambiar rol | P | EP-14 | userId acotado por tablero; proteger creador y refrescar permisos. |
| F25 | Confirmar retiro | P | EP-15 | Retirar, limpiar asignaciones, actualizar tarjetas y conservar autorías. |
| F26 | Leer listas activas/archivadas | C | EP-11, EP-16 | EP-11 activos. EP-16 archivadas solo A/M. |
| F27 | Seleccionar, abrir edición o consultar archivadas | L | Local | Selección y diálogo independientes de escritura. |
| F28 | Crear lista | P | EP-17 | Nombre y WIP, categoría inicialmente null, orden persistido. |
| F29 | Editar nombre y WIP | P | EP-18 | PATCH disperso de nombre/WIP. Sobreocupación bloquea admisión. |
| F30 | Confirmar archivo | P | EP-19 | Archivo conserva hijos y orden. |
| F31 | Restaurar lista | P | EP-19 | Restauración conserva hijos y aplica límite de admisión. |
| F32 | Leer tarjetas del Kanban | C | EP-11 | Card[] completo, agrupable por lista, excluye archivadas/retiradas. |
| F33 | Abrir detalle, editar o confirmar retiro | C | EP-20 | Detalle con tarjeta, checklist y comentarios. Acciones reservadas por rol. |
| F34 | Crear tarjeta | P | EP-21 | Crear texto y validar WIP en la misma transacción; selectores vacíos. |
| F35 | Editar título y descripción | P | EP-22 | Edición dispersa de texto, sin selectores, conserva valores no enviados. |
| F36 | Retirar tarjeta confirmada | P | EP-23 | Retiro lógico idempotente con cupo liberado e historial conservado. |
| F37 | Preparar traslado por diálogo | L | Local | Diálogo de ancla y destino, cancelar local. |
| F38 | Arrastre, desplazamiento y cancelación | L | Local | Arrastre, Escape, autofocus y scroll locales; commit corresponde a F39. |
| F39 | Traslado o reordenamiento confirmado | P | EP-24 | Mismo gesto, autoancla no-op, WIP, ancla/origen obsoletos y MoveResult completo. |
| F40 | Ocupación e indicador WIP | C | EP-11 | Wip real por lista antes del filtro; null para ilimitado. |
| F41 | Abrir o cancelar borrador | L | Local | Abrir o cancelar borrador; capturar versión al abrir. |
| F42 | Añadir/quitar responsables y mostrar nombres | L | Local | Editar conjunto de responsables por membresía en memoria. |
| F43 | Elegir/quitar vencimiento y elegir prioridad | L | Local | Convertir fecha ISO al input, quitar fecha, elegir prioridad sin forzar nuevo control. |
| F44 | Aplicar conjunto de selectores | P | EP-25 | PUT atómico, If-Match previo a toda escritura, 412 conserva borrador. |
| F45 | Consultar catálogo y resolver etiquetas | C | EP-11 | Catálogo y relaciones para resolver etiquetas por ID. |
| F46 | Asociar/desasociar en borrador | L | Local | Editar vínculos en borrador, commit corresponde a F44. |
| F47 | Abrir catálogo, editar borrador y cancelar | L | Local | Preparar y cancelar catálogo; altas/bajas siguen siendo escrituras independientes. |
| F48 | Crear etiqueta | P | EP-26 | Alta de etiqueta acotada y usable sin guardar selectores. |
| F49 | Editar etiqueta | P | EP-27 | Editar campos de catálogo, no tocar sus enlaces. |
| F50 | Confirmar eliminación del catálogo | P | EP-28 | Borrar etiqueta y enlaces, actualizar timestamps y reconciliar borradores. |
| F51 | Leer checklist y progreso | C | EP-20 | Checklist e ítems ordenados; progreso local. |
| F52 | Preparar/cancelar edición o eliminación | L | Local | Preparación/cancelación y confirmación locales. |
| F53 | Crear y renombrar checklist | P | EP-29, EP-30 | Alta única y renombre de checklist conservando ítems. |
| F54 | Eliminar checklist confirmado | P | EP-31 | Baja confirmada y cascada de ítems. |
| F55 | Añadir/editar ítem | P | EP-32, EP-33 | Posición de alta y edición de texto sin tocar estado. |
| F56 | Marcar/desmarcar ítem | P | EP-34 | Booleano estricto para A/M; deshacer el checkbox si error. |
| F57 | Quitar ítem confirmado | P | EP-35 | Quitar ítem con 204 y orden del resto intacto. |
| F58 | Consultar comentarios y autor | C | EP-20 | Comentario con nombre actual y sin correo, orden temporal estable. |
| F59 | Publicar comentario | P | EP-36 | Publicar texto con autor de sesión y evento transaccional. |
| F60 | Buscar en título y descripción | L | Local | Búsqueda local usa título y descripción de vista completa. |
| F61 | Filtrar por responsable, etiqueta, prioridad, vencimiento | L | Local | Multivalor OR intracategoría y AND entre categorías, día local del navegador. |
| F62 | Limpiar y reconciliar criterios | L | Local | Limpiar y reconciliar criterios con catálogo y miembros autorizados. |
| F63 | Leer historial de tablero | C | EP-37 | Historial ordenado con actor histórico, null explícito para legado no verificable. |
| F64 | Registrar eventos de dominio | P | Sección 6, tabla de eventos | Evento de cada escritura de dominio en su mismo commit; sin ruta de escritura. |
| F65 | Consultar métricas generales y por lista | C | EP-38 | Conteos activos y relativo al máximo, indicadores sin clasificación null. |
| F66 | Menú, enlaces, diálogo nativo y foco | L | Local | Navegación, botones y eventos del diálogo se conservan localmente. |
| F67 | Catálogo de diseño y ejemplos | D | Demo / excluido | Catálogo de diseño de demostración sin estado de servidor. |
| F68 | Raíz, ruta desconocida y Home | D | Demo / excluido | Raíz y wildcard locales. Home sigue sin ruta. |
| F69 | Cargar estilos y formatos derivados | L | Local | Formateo, estilos, estados visuales e iniciales son locales. |

P es persistencia y C comunicación. Especificadas 29 P y 17 C. L y D preservan el trabajo local y demostración. En F64 la referencia está en la tabla de eventos de sección 6 y en las mutaciones de dominio. F65 conserva la visualización actual con indicadores semánticos nulos. No se cuenta una ruta independiente para una consulta ya satisfecha por una lectura agrupada.

### Aceptación de implementación

En una base aislada, crear al menos un ADMIN creador, otro ADMIN, un MIEMBRO, un OBSERVADOR y una cuenta ajena. Ejercitar cada ficha, aplicar el caso de aceptación y comprobar response status/cuerpo y errores aplicables. Correlacionar las pruebas con F01–F69. Ejecutar dos conexiones concurrentes para alta de tarjeta en último cupo, alta de checklist, apertura de sesión frente a rotación, conflicto de selectores, retirada de miembro frente a una escritura y movimiento con origen obsoleto. Comprobar rollback de la escritura cuando falla el evento. Probar una foto válida cercana a 2 MiB y rechazo de bytes falsificados, tamaños excesivos y dimensiones no permitidas. Verificar rol real, Session Pooler y TLS en entorno autorizado.

Para la aceptación web comprobar salida tras credencial, formulario intacto ante CURRENT_PASSWORD_INVALID, drag sobre sí misma, cancelación y foco en diálogos, actualizaciones tardías en el mismo tablero, cambio de tablero y revocación, y métricas con filtros activos. Las pruebas locales previas de mocks y controller forman la línea base, no acreditan API implementada.

## 11. Trazabilidad operativa Jira

Distribución propuesta a partir de V2.0. Los números KAN se usan como agrupadores de trabajo, a falta de fichas Jira verificadas. Confirmar títulos y criterios con el equipo antes de registrar dependencias. Ninguna asignación se presenta como oficial ni como aprobación.

| Paquete Jira | Alcance propuesto |
| --- | --- |
| KAN-36 y KAN-37 | Configuración base, transacciones, errores, roles, migraciones M01/M02 y verificación TLS. |
| KAN-38 y KAN-41 | Identidad y perfil, EP-01–06. |
| KAN-39 | Inventario, tablero y vista Kanban, EP-07–11. |
| KAN-40 | Directorio y gestión de membresías, EP-12–15. |
| KAN-42 | Listas, EP-16–19. |
| KAN-43 | Detalle, alta, edición y retiro de tarjetas, EP-20–23. |
| KAN-44 | EP-24 y protocolo WIP aplicado a EP-11/17/18/19/21. |
| KAN-45 | Selectores y catálogo, EP-25–28. |
| KAN-46 | Checklist, ítems y comentarios, EP-29–36. |
| KAN-47 | Historial EP-37, búsqueda local y trazabilidad de eventos F64. |
| KAN-48 | Métricas EP-38, integración de indicadores y entregables. |
| KAN-49 | Pruebas HTTP y Angular, validación de cobertura, grants y documentación. |

Primero base e identidad, luego tableros/membresías y estructura Kanban, después tarjetas y WIP. Con la proyección de tarjeta validada, seguimiento, métricas y lectura de historial se pueden desarrollar en paralelo. Los eventos se escriben al implementar cada mutación. KAN-49 valida el conjunto.

## 12. Reservas, contraste con V1.1 y decisiones

| Reserva de V1.1 | Estado en V2.1 |
| --- | --- |
| EP-20 Reordenar columnas | Sin flujo Angular, pendiente de confirmar requisito oficial. |
| EP-28 Archivar tarjeta individual | Sin flujo Angular, pendiente de confirmar requisito oficial. |
| EP-29 Restaurar tarjeta individual | Sin flujo Angular, pendiente de confirmar requisito oficial. |
| EP-53 Editar comentario | Sin flujo Angular. Su fecha de edición exigiría decisión de persistencia si se aprueba. |
| EP-54 Borrar comentario | Sin flujo Angular, pendiente de alcance de moderación/retención. |
| EP-59 Historial por tarjeta | Sin flujo Angular. El historial por tablero conserva cardId y tarjetas retiradas. |
| EP-62 Métricas por responsable | Sin flujo Angular, pendiente de confirmar requisito oficial. |

V1.1 usa enteros/ADMINISTRADOR, permite más escritura a MIEMBRO y lectura de informes a otros roles. V2.1 aplica UUID/ADMIN y permisos efectivos. Al proteger siempre al creador, se refuerza el mínimo de ADMIN de V1.1. El borrado definitivo de V1.1 se sustituye por retiro lógico para preservar relaciones. La política de WIP contradice la reducción estricta de EP-55 y RN-07 de V1.1: la decisión autorizada para V2.1 es limitar admisión, manteniendo ocupación existente y restauración. El equipo debe confirmar que esta interpretación satisface la exigencia académica. Si la autoridad del requisito exige una invariante estricta, requerirá una revisión de alcance y criterios, sin reinterpretar silenciosamente V2.1.

V1.1 también propuso búsqueda paginada, filtros adicionales de servidor, historial filtrado y métricas más amplias. Para las pantallas vigentes se usan búsqueda local, historial simple y métricas básicas. Confirmar estos extras contra requisitos RF/CU. Categorías quedan como lectura nullable, sin editor nuevo ni inferencia a partir del nombre. Sin acta de profesor o equipo sobre Jira y reservas, el dictamen se limita a la compatibilidad con Angular actual.

### Cierre de los hallazgos de V2.0

La auditoría de origen numeró H–W. Esta relación identifica la resolución dentro del contrato.

| Hallazgo | Resolución |
| --- | --- |
| H, I, U | Secciones 2/3 y EP-02/03/05/06: serialización de credenciales, códigos específicos, sesión revocable y migración detallada. |
| J, K | Sección 6 y EP-24/25: autoancla no-op, respuesta por listas y precondición atómica contra borrador obsoleto. |
| L | Sección 3 y EP-05: límite JSON y binario, validación decodificada, dimensiones y alcance propio. |
| M | Secciones 2/5/10: ámbito, estados de ancestros, lectura de hijos, cierre e invalidación contextual. |
| N, T | Secciones 6/12 y EP-10/18/19/21/24: límite de admisión autorizado y alcance oficial pendiente de cotejo. |
| O, S | Secciones 6/9 y EP-37: snapshot verificable para nuevos eventos, null legado, grants y no-op sin UPDATE. |
| P, Q, R | Secciones 2/4/6/7/10: DTO, orden, invalidación, errores, captura de cascadas y respuestas. |
| V, W | Secciones 4/11: Jira como propuesta y transformación DATE/UTC de una sola frontera. |

## 13. Fuentes y revisión del documento

Código de revisión efbd21a: frontend/src/app (rutas, modelos, componentes, templates, formularios y mocks), frontend/tests/audit/services.test.ts y backend/src (AppController, AppModule, main y DatabaseService). La extracción previo a V2.1 cubre 112 bindings, 50 métodos públicos de mocks, 39 declaraciones TS, 20 reglas y el esquema completo. Revisar además docs/frontend/functional, docs/architecture y docs/frontend y docs/integration (rest-integration, postgresql-model, pending-decisions, supabase).

Fuentes PostgreSQL de la revisión: database/schema.sql, seed.sql, examples.sql, tests.sql y verify.sql. Fuentes documentales: extracción V1.1 incluida en el historial de auditoría, Word V2.0 identificado por SHA-256 e883bb47b32ba2330087745b39d3b18a4f7866dfaaa4f42e308cb5610e883142, los 11 archivos de docs/archive/rest-v2-evidence y los seis de docs/archive/rest-v2-validation, en especial 05-required-corrections.md.

Pruebas locales de referencia ejecutadas durante la validación: 19 casos de Angular y un unitario NestJS pasaron. Los compiladores Angular y NestJS se comprobaron sin emitir artefactos. No se ejecutó el e2e que inicia el pool configurado, ni PostgreSQL remoto.

Validación documental V2.1: 38 rutas únicas, 69 unidades revisadas y 46/46 unidades de servidor suficientemente especificadas para implementar el alcance Angular. La aceptación operativa sigue condicionada a implementar y probar en una base aislada. No se modificaron esquemas ni la instancia de Supabase.
