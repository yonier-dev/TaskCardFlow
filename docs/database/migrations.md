# Entrega SQL de KAN-37

El [contrato REST V2.1](../api/rest-v2.1.md) §9 es normativo. El modelo de partida V2.0 tenía 12 tablas. El modelo relacional V3.0 desplegado contiene 13 tablas, 75 columnas, 13 PK, 19 FK, 11 restricciones UNIQUE, 23 CHECK y 34 índices, incluidos los implícitos. Los 66 constraints enumerados excluyen NOT NULL, que se cuenta en la nulabilidad de columnas. Se mantiene la función de trigger existente y su único trigger de aplicación.

## Según el punto de partida

| Caso | Procedimiento |
| --- | --- |
| Base nueva aislada | Usar el esquema public vacío con taskcardflow_app ya disponible. Ejecutar [schema.sql](../../database/schema.sql) y luego [seed.sql](../../database/seed.sql) si se desean fixtures. El esquema nuevo ya incluye M01/M02. Probar con [tests.sql](../../database/tests.sql), [examples.sql](../../database/examples.sql) y [verify.sql](../../database/verify.sql). |
| Actualización de base que ya contiene V2.0 | Durante una ventana sin escrituras y con respaldo verificado, guardar el resultado previo de [verify-post-migration.sql](../../database/migrations/verify-post-migration.sql). Ejecutar [001_sesiones.sql](../../database/migrations/001_sesiones.sql) y después [002_historial_actor_nombre.sql](../../database/migrations/002_historial_actor_nombre.sql), con rol administrativo. Repetir verificación. No aplicar schema.sql ni seed.sql. |
| Ensayo de actualización | En otra base aislada, cargar schema.sql y seed.sql de ac3053c, recuperados con git show de esa revisión en vez de crear otro checkout. Ejecutar [test-upgrade.psql](../../database/migrations/test-upgrade.psql) con psql y rol administrativo. Este archivo reproduce el grant histórico de historial de la instancia, comprueba las filas legadas exactamente y ejecuta regresiones. |

Los archivos 001, 002 y verify-post-migration.sql son SQL simple apto para Supabase SQL Editor. El ensayo usa metacomandos de psql y nunca se ejecuta en la base compartida. Cada migración confirma su propia transacción. Si una falla, revertir esa transacción, inspeccionar el catálogo y volver a ejecutar solo la que no se confirmó. Si una revisión posterior detecta un problema tras COMMIT, preservar datos y preparar corrección o recuperación autorizada desde respaldo. No revertir con DROP de sesiones o de snapshots poblados.

## Comprobación posterior

Comparar antes y después base_counts y la huella historial_v20 con tráfico detenido. La huella excluye actor_nombre y permite comparar los eventos anteriores sin devolver sus datos. En el ensayo local se compara el contenido legado con EXCEPT ALL. Confirmar las formas de las columnas, 13 tablas/75 columnas, constraints temporales, el CHECK histórico con validated=false, índice de usuario, RLS/política de sesiones, grants de aplicación, ausencia de grants efectivos de roles del proveedor sobre sesiones y trigger preservado. En Supabase confirmar además que los flags RLS anteriores siguen activos, así como el estado de Data API por separado.

Comparar la instalación nueva y la actualizada con la salida de verify-post-migration.sql para estructura y con el catálogo de verify.sql (columnas, PK/FK/UNIQUE/CHECK, índices y trigger). Excluir recuento/huella y ACL o políticas preexistentes del entorno al comparar el modelo físico. Las ACL y RLS de la base antigua son configuración de despliegue; las migraciones no recrean ni reemplazan la configuración de las 12 tablas. Para el ensayo de ambos caminos usar la misma configuración de roles de prueba. La salida de verify.sql identifica cualquier diferencia adicional.

## Responsabilidades de ejecución

M01 usa el rol compartido taskcardflow_app existente, le da SELECT, INSERT y UPDATE sobre sesiones y limita su acceso mediante una política de RLS de infraestructura. No otorga DELETE, TRUNCATE ni DDL. Revoca grants directos por defecto de PUBLIC y de roles del proveedor presentes sobre la tabla nueva. Verificar derechos heredados y propiedad con la consulta posterior. La limpieza eventual de filas expiradas queda a cargo del administrador fuera del runtime y tras la ventana de reintento del contrato.

M02 conserva ACL/RLS existentes de historial. El rol app requiere SELECT/INSERT y carecer de UPDATE/DELETE/TRUNCATE, incluso heredados o a nivel de columna. En instalación nueva schema.sql concede SELECT/INSERT directos; la configuración de las políticas base y de las demás tablas se provisiona según el entorno. El CHECK NOT VALID conserva legado y rechaza inserciones nuevas con NULL o blancos. NestJS escribirá el nombre que observe al generar el evento, en la misma transacción. No se copia el nombre actual a las filas legadas.

No hay M03. REST V2.1 §6 usa `tarjetas_fecha_actualizacion` para reordenamientos reales y cascadas. Las futuras escrituras deben actualizar las filas afectadas, incluidas tarjetas retiradas cuando una FK quite vínculos, evitando UPDATE en no-ops. El trigger marca el tiempo de la sentencia. No genera historial ni revoca sesiones.

## Resultados del ensayo aislado

La instalación limpia y la actualización desde ac3053c pasaron en PostgreSQL 18.7 sobre un clúster desechable de WSL, accesible solo por socket Unix. Pasaron schema.sql, seed.sql, tests.sql, examples.sql, verify.sql y la verificación posterior en los caminos aplicables. Se observaron 21 rechazos esperados por recorrido. Los volcados de esquema sin propietario ni privilegios coincidieron tras excluir las marcas aleatorias de pg_dump. La verificación estructurada confirmó permisos de aplicación, revocación de grants por defecto de roles ficticios del proveedor en sesiones, RLS, restricciones y trigger. Los recuentos y las huellas de todas las filas base coincidieron antes y después, excluyendo actor_nombre del historial; el ensayo cotejó también las filas de historial legado.

En Supabase se confirmó por READ ONLY PostgreSQL 17.12, gen_random_uuid nativa, tablas de referencia, rol de aplicación y trigger activo. M01/M02 usan sintaxis disponible en PostgreSQL 17. El DDL se ensayó en PostgreSQL 18.7. El clúster temporal se retiró.

## Aplicación y verificación en Supabase

El responsable confirmó la aplicación manual de M01 y M02 en **PostgreSQL 17.12** y comunicó los resultados siguientes. Las pruebas de instalación nueva y actualización se ejecutaron en **PostgreSQL 18.7** local.

| Control | Resultado posterior comunicado |
| --- | --- |
| Estructura | 13 tablas, 75 columnas, 13 PK, 19 FK, 11 UNIQUE y 23 CHECK. RLS activo en las 13 tablas. |
| Conservación | Recuentos originales conservados, 48 registros. Huella del historial legado idéntica antes y después: `d89347cdcb33d27124a9d792804f65dd`. Los recuentos no comparan el contenido de todas las tablas. |
| Rol de ejecución | taskcardflow_app sigue siendo el único rol compartido. app_role_restricted, app_sessions_allowed y app_history_append_only son true. sessions_provider_grants es 0. |
| M01 | Restricciones validadas, índice ix_sesiones_usuario presente y política sesiones_app asignada a taskcardflow_app. |
| M02 | ck_historial_actor_nombre permanece NOT VALID para conservar el legado. |
| Fechas de tarjetas | El único trigger, tarjetas_fecha_actualizacion, se conserva. |

La verificación posterior es evidencia aportada por el responsable. Esta entrega no acredita un respaldo de la base remota. Las migraciones ya se aplicaron y no deben repetirse en ese entorno.
