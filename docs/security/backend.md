# Seguridad y errores de dominio

TLS, pool y rol dedicado existen. Autenticación y autorización REST, DTO, manejo de errores de dominio y CORS esperan implementación. [Contrato §§2–6](../api/rest-v2.1.md)

- Usar scrypt asíncrono con parámetros V2.1, JWT con claims verificados y sesión persistente. Rate limit por operación/identidad e IP. Serializar apertura y rotación con FOR NO KEY UPDATE de usuario, recotejar credencial bajo lock y revocar sesiones en el mismo COMMIT. Login y logout conservan sus códigos específicos. No registrar hashes, fotos, tokens ni passwords.
- Reautenticar al cambiar correo o contraseña. EP-05 revoca otras sesiones cuando cambia correo y EP-06 revoca todas. 403 CURRENT_PASSWORD_INVALID deja la sesión válida. Foto privada, máximo 2 MiB decodificados, contenido/dimensiones realmente validados y límites HTTP por ruta.
- Derivar tablero del recurso y verificar pertenencia actual, rol y estados de ancestros. Revalidar en escrituras bajo sesión → tablero → dependencias. ADMIN gestiona estructura y relaciones; MIEMBRO puede escribir texto de tarjeta, marcar ítem y comentar. OBSERVADOR solo lee proyecciones permitidas. Creador siempre ADMIN. Correo solo para identidad propia y gestión.
- Uniformar code, message y field opcional. 404 indistinguible para recursos ajenos/inexistentes, 403 rol insuficiente, 409 conflicto de estado, 412 y 428 para EP-25, 204 sin cuerpo. 400 para forma, 413/415 para payload, 429 para límite, 503 para dependencia transitoria. Traducir restricciones conocidas sin mostrar SQL.
- CORS acotado al origen Angular admitido y las cabeceras Authorization, Content-Type e If-Match, HTTPS externo, rol mínimo en PostgreSQL, JWT_SECRET fuera del repositorio. Usar el [protocolo de permisos y transacciones](../database/postgresql.md) y las [pruebas de aceptación](../testing/acceptance.md).

La migración M01 define RLS y SELECT/INSERT/UPDATE sobre sesiones para el rol de ejecución existente. Limpiar filas expiradas es una operación administrativa. M02 agrega el snapshot sin habilitar mutaciones de historial. Ambas están desplegadas. La verificación posterior comunicada confirmó que el rol compartido solo agrega eventos al historial y que los roles del proveedor carecen de grants efectivos sobre sesiones. [Runbook](../database/migrations.md)

## Aplicación en KAN-38

El hash se guarda como scrypt, versión, N, r, p, salt hexadecimal y derivado
hexadecimal, separados por el carácter dólar. La verificación ejecuta scrypt
también ante una cuenta inexistente o un marcador inválido. Se permiten dos
derivaciones simultáneas y una espera de hasta 32 operaciones. Al saturarse se
devuelve 503. Los hashes y las credenciales no forman parte de los DTO de salida.

El limitador en memoria aplica una ventana móvil de 60 s, con 10 intentos por
IP y operación y 5 por correo normalizado en login. Cada proceso mantiene
sus propios contadores. Los contadores se pierden al reiniciar. El backend
usa la IP del socket e ignora X-Forwarded-For. Detrás de un proxy, los
clientes de ese proxy comparten el límite por IP. Para aplicar un límite por
IP de cliente en ese entorno, configurarlo en el proxy confiable sin confiar
en cabeceras arbitrarias. Configurar allí también el límite de cuerpo.

[Implementación de autenticación](../../backend/src/auth/) · [Configuración](../../README.md#ejecución-con-dos-terminales)

## Aislamiento de tableros

KAN-39 obtiene la identidad del JWT y la sesión persistente; la membresía
vigente determina el acceso al tablero. La comprobación definitiva de una
mutación ocurre después de bloquear sesión y tablero, en ese orden. Logout
espera las escrituras que ya adquirieron el bloqueo compartido de sesión.
El directorio Person solo proyecta id de membresía, id de usuario y nombre.

Las escrituras retornan después de COMMIT y revierten tablero, membresía e
historial juntos ante un error. Se permiten hasta dos reintentos por
serialización o deadlock tras rollback confirmado. Un resultado incierto de
COMMIT devuelve 503 y requiere reconciliar con una lectura. Los eventos
registran el nombre del actor y detalles fijos sin información de identidad
privada. [Trazabilidad HTTP](../testing/acceptance.md#verificación-de-kan-39)

## Directorio administrativo

Las cuatro operaciones de miembros requieren ADMIN vigente y tablero activo.
La búsqueda por correo ocurre después de autorizar. La revisión posterior al
bloqueo del tablero detecta degradaciones y retiros concurrentes. El creador
queda protegido incluso frente a otro ADMIN. La gestión devuelve el correo
en Member. Person de Kanban sigue limitado a IDs y nombre. Los eventos de
membresía conservan la identidad del actor y un detalle generado por servidor
sin correo ni credenciales.

## Alcance de listas

Las mutaciones identificadas por listId resuelven el tablero mediante SQL y
vuelven a comprobar la relación después de bloquear el tablero. Los errores
de listas ajenas e inexistentes comparten el 404. Se revalidan la sesión,
la membresía, el rol y el estado bajo el orden sesión, tablero y lista. La
posición se asigna con el tablero bloqueado y el evento se confirma junto
con la mutación.

## Alcance de tarjetas

El servidor resuelve tablero y lista desde la tarjeta. Las escrituras
bloquean sesión, tablero, lista y tarjeta en ese orden según corresponda.
Se verifica el rol vigente tras adquirir el bloqueo de tablero y la sesión
antes de mutar. El historial se confirma junto con el cambio. El detalle
oculta tarjetas retiradas o ajenas y el directorio de autores proyecta el
nombre sin exponer su correo ni depender de una membresía vigente.

## Alcance de selectores y etiquetas

Solo ADMIN vigente del tablero activo puede ejecutar EP-25 a EP-28.
Las rutas por recurso derivan el tablero de su relación persistida y
revalidan alcance, rol y estado al obtener el bloqueo de tablero.
EP-25 verifica además la lista y la tarjeta activas. Las relaciones
inválidas de responsables o etiquetas reciben una respuesta genérica.

La comparación de `If-Match` se ejecuta con los bloqueos adquiridos y
antes de la primera escritura. Los rechazos y las operaciones sin cambios
efectivos conservan filas, timestamps e historial. Los eventos guardan
el actor obtenido de la sesión y un detalle fijo generado por servidor.

## Historial de solo anexado

EP-37 revalida sesión y membresía en la instantánea de lectura. Solo ADMIN
de tablero activo puede leer sus eventos. El estado de archivo se comprueba
después del alcance y el rol. La proyección usa el snapshot del actor y
selecciona exclusivamente los campos de Activity.

El ejecutor local instala el esquema con un propietario de fixture y
mantiene `taskcardflow_app` como rol distinto, sin superusuario ni propiedad
sobre historial. La prueba adopta el rol con `SET LOCAL ROLE`. SELECT e
INSERT funcionan y PostgreSQL devuelve `42501` para UPDATE, DELETE y
TRUNCATE. La transacción de comprobación se revierte. Los permisos
efectivos de Supabase corresponden a la evidencia de KAN-37.

## Acceso a métricas

EP-38 exige sesión persistente, pertenencia vigente y rol ADMIN antes
de comprobar archivo. El identificador de tablero se valida en HTTP y
se pasa como parámetro SQL. La consulta devuelve el ID y nombre de cada
lista activa junto con los conteos agregados. La transacción de solo
lectura abarca la autorización y la consulta.
