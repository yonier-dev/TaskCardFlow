# Correspondencia PostgreSQL y frontend

La revisión es estática y se basa en [schema.sql](../../../database/schema.sql), [seed.sql](../../../database/seed.sql), [examples.sql](../../../database/examples.sql), [modelos y mocks](../../src/app), la [auditoría](../audit/README.md) y el [modelo relacional](rest-integration.md#postgresql-y-transacciones). El DDL usa UUID, restricciones estándar y gen_random_uuid de PostgreSQL moderno. No requiere extensiones propias de Supabase.

| Frontend | Tabla | Datos, relaciones y validaciones V2.0 |
| --- | --- | --- |
| AuthMock y perfil | usuarios | UUID, nombre no blanco hasta 120, correo sin espacios hasta 254 con índice único en minúsculas, hash no blanco, foto opcional y registro TIMESTAMPTZ. NestJS genera hashes seguros, sin reutilizar el mecanismo del mock. |
| Board / BoardsMock | tableros | Creador válido, nombre no blanco, fecha por defecto y archivado falso. FK diferible exige membresía ADMIN del creador al confirmar. |
| BoardMembership / BoardsMock | miembros_tablero | Par usuario–tablero único, rol ADMIN, MIEMBRO u OBSERVADOR y fecha de ingreso. Eliminar una membresía elimina sus asignaciones, conservando comentarios e historial. |
| BoardList / ListsMock | listas | Nombre no blanco, posición no negativa y única por tablero, WIP positivo o NULL y archivado falso. Categoría opcional TODO, IN_PROGRESS o DONE, independiente del nombre. |
| Card / CardsMock | tarjetas | FK compuesta a lista y tablero, título no blanco hasta 200 y descripción opcional. Prioridad nullable BAJA, MEDIA o ALTA. Vencimiento DATE. Creación, actualización y retiro se expresan con TIMESTAMPTZ. |
| Etiquetas / LabelsMock | etiquetas, tarjetas_etiquetas | Nombre no blanco hasta 80 y color hexadecimal de seis dígitos. PK compuesta para la asociación. FK compuestas hacen coincidir el tablero de ambas entidades. Eliminar la etiqueta elimina sus vínculos. |
| Responsables / CardsMock | asignaciones | Membresía y tarjeta del mismo tablero, par único, fecha por defecto. |
| Checklist / CardActivityMock | checklists, items_checklist | Un checklist por tarjeta, nombre no blanco, texto de ítem no blanco y completado falso por defecto. Posición no negativa y única diferible dentro de cada checklist. |
| Comentario / CardActivityMock | comentarios | Tarjeta y usuario válidos, texto no blanco y fecha por defecto. Orden determinista por fecha e ID. La API autoriza al autor al publicar. |
| Eventos / HistoryMock | historial | Autor, tablero, acción y detalle obligatorios, fecha por defecto, tarjeta opcional del mismo tablero. El ID de autor permanece estable. Sin duplicar nombre ni correo histórico como columnas. |
| Búsqueda y métricas | Derivadas | Excluir tablero/lista archivados y tarjetas archivadas o retiradas en consultas activas. Categoría de lista define la clasificación; NULL se cuenta como sin clasificar. |

## Integridad y decisiones implementadas

- El modelo relacional V3.0 conserva las 12 tablas base con sus 18 FK y agrega sesiones y su FK a usuarios. Total de 13 tablas y 19 FK. La FK diferible del creador obliga a que tablero y membresía ADMIN se creen en la misma transacción. También impide confirmar el retiro o degradación de esa membresía mientras el tablero la referencia. No se automatiza la creación de membresías ni se habilitan transferencias del creador en la API.
- Las FK compuestas convierten el tablero de una asociación en una condición declarativa. Las actualizaciones de lista, membresía, etiqueta, tarjeta o historial que rompan el vínculo quedan bloqueadas. El historial permite id_tarjeta NULL para eventos generales. Las tres cascadas se limitan a vínculos de etiquetas, asignaciones de membresías e ítems de checklist.
- eliminada_en indica retiro lógico y prevalece sobre archivada. Las tarjetas retiradas conservan posición histórica, pero su posicion_ocupada generada pasa a NULL y libera el puesto. Las archivadas sin retiro conservan el puesto. La unicidad diferible permite intercambios dentro de una transacción. Una eventual recuperación de tarjetas retiradas necesita asignar una posición libre y comprobar WIP; no se define esa operación como requisito actual.
- El trigger tarjetas_fecha_actualizacion usa la marca temporal de la sentencia y un search_path restringido a pg_catalog. El rol de aplicación tendrá SELECT e INSERT sobre historial y carecerá de UPDATE, DELETE y TRUNCATE sobre esa tabla. Se deben revisar grants heredados y limitar propiedad y administración a otro rol. La API registra el evento y la mutación en la misma transacción. No copie secretos al detalle del evento.
- Se añadieron ocho índices para integrantes y etiquetas por tablero, tarjetas activas por lista y posición, vencimiento activo por tablero, responsables por tarjeta, asociaciones por etiqueta, comentarios por tarjeta y fecha, e historial por tablero y fecha. El índice único de checklist/posición ya cubre el acceso a sus ítems. La selectividad y el impacto deben medirse con EXPLAIN tras cargar datos representativos.
- El esquema y el seed son transaccionales y no idempotentes. El seed usa UUID fijos y un marcador de hash inválido. Los ejemplos y las pruebas deben ejecutarse sobre una base aislada y terminan con ROLLBACK. La lectura de verificación distingue inventario de catálogo y comprobaciones de datos.

## Concurrencia propuesta

En cada alta o movimiento entrante, inicie una transacción en una sola conexión. Bloquee las listas involucradas por ID en orden estable, confirme tablero, estado y permisos, y cuente tarjetas activas después de adquirir el bloqueo. Si la ocupación de destino ya alcanza WIP, rechace sin cambios. Si hay cupo, actualice posiciones, tarjeta e historial en la misma transacción. Coordine las demás operaciones que cambien ocupación y la edición del límite con el mismo bloqueo. Para intercambiar posiciones, difiera las restricciones UNIQUE correspondientes dentro de la transacción. El reordenamiento interno no aumenta ocupación.

## Adaptación de la API y de los diagramas

Serialice el vencimiento como YYYY-MM-DD, sin conversión implícita de zona. Al integrar el DTO actual, transforme Baja/Media/Alta a BAJA/MEDIA/ALTA y preserve NULL. Los eventos y las fechas de creación conservan una marca temporal con zona. La interfaz deberá exponer selección semántica de lista antes de gestionar categorías desde Angular; mientras tanto, las listas nuevas pueden quedar sin clasificar. La clasificación nunca deriva del nombre ni de la posición. El conteo Completadas usa DONE y En curso usa IN_PROGRESS excluyendo archivo y retiro. Las listas NULL contribuyen al total pero no a esos indicadores.

El DER V4.0 conserva categoría, prioridad, retiro lógico y posición de ítems. El modelo relacional PostgreSQL V3.0 conserva la columna generada posicion_ocupada, el vencimiento DATE y las claves compuestas de alcance y creador. La [integración](rest-integration.md) y las [decisiones pendientes](pending-decisions.md) describen los acuerdos que todavía corresponden al equipo.

El objetivo REST V2.1 incorpora sesiones y el snapshot actor_nombre en historial. El responsable confirmó que ambos cambios se aplicaron y verificaron en Supabase PostgreSQL 17.12. Se conserva tarjetas_fecha_actualizacion. [Runbook y cambios en los diagramas](../../../backend/docs/database/postgresql.md)
