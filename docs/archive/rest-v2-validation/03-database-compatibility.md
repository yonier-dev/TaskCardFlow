# Compatibilidad con PostgreSQL y arquitectura existente

La revisión `efbd21a` conserva Angular, NestJS, `pg`, PostgreSQL y `DatabaseService`. El servicio configura un pool de tres conexiones por proceso, elimina de la URI parámetros con prefijo `ssl`, carga CA y aplica `rejectUnauthorized: true`; hace SELECT 1 al iniciar y cierra el pool al terminar. Eso acredita configuración de TLS en código. La modalidad **Supabase Session Pooler**, el hostname efectivo, la CA remota, el esquema instalado y el rol efectivo se deben comprobar en el entorno autorizado. No se leyó `.env`, ni se conectó al proveedor. NestJS solo expone la ruta raíz, por lo que ninguna ficha de V2.0 se considera implementada. [DatabaseService](../../../backend/src/database/database.service.ts#L17) · [Arranque](../../../backend/src/main.ts) · [Guía de Supabase](../../integration/supabase.md)

## Correspondencia de las 12 tablas

| Tabla | Operaciones relevantes V2.0 | Compatibilidad y trabajo necesario |
| --- | --- | --- |
| usuarios | EP-01/02/04–06, 11–15, 20, 36/37 | UUID, nombre, correo y hash. El índice lower(correo) admite unicidad concurrente; SQL no valida formato. TEXT foto basta para Data URL acotada. El actor actual de comentarios se obtiene vía usuario incluso si se le retira del tablero. |
| tableros | EP-07–16 y ámbito de hijos | FK diferible del creador obliga a insertar tablero y membresía ADMIN dentro de la misma transacción. Bloqueo de fila permite un protocolo simple compartido por escrituras. |
| miembros_tablero | EP-07/08/11–15/25 | Unique usuario-tablero soporta ruta por userId bajo boardId. Vínculos y responsables usan id_miembro. El rol SQL ADMIN coincide con V2.0. |
| listas | EP-11/16–21/24/38 | Posición int no negativa, unique diferible, archivo, categoría nullable y WIP. El esquema no comprueba ocupación agregada ni el estado del ancestro. |
| tarjetas | EP-11/20–25/28/38 | FK lista-tablero, DATE, prioridad SQL en mayúsculas, retiro lógico y posición liberada. La posición ocupada incluye archivadas no retiradas. Trigger en UPDATE físico de tarjeta, no por cambiar solo relaciones. |
| etiquetas | EP-11/25–28 | Catálogo intra-tablero, nombre ≤80 y color hex; validar y normalizar en servicio. |
| tarjetas_etiquetas | EP-11/20/25/28 | PK compuesta y FK de mismo tablero. Borrado de catálogo borra vínculos; registrar afectados antes de borrar. |
| asignaciones | EP-11/15/20/25 | Unicidad miembro-tarjeta, FK compuestas y cascada al retirar miembro. No usar id_asignacion como assigneeIds. |
| checklists | EP-20/29–35 | Una fila por tarjeta. No se toca al retirar tarjeta; DELETE de checklist arrastra ítems. |
| items_checklist | EP-20/29–35 | Posición requerida y unique diferible. Crear al final bajo bloqueo y ordenar siempre en proyección. El estado tiene default false y es NOT NULL. |
| comentarios | EP-20/36 | Conservan id_usuario. Texto requerido y fecha automática. Ausencia de fecha_edicion es suficiente para publicar/leer, no para la edición reservada de V1.1. |
| historial | EP-08–10, 13–15, 17–19, 21–36 y 37 | Usuario y tablero requeridos; tarjeta opcional del mismo tablero. No hay snapshot ni grants append-only versionados. El retiro conserva FK. |

Las tres cascadas del DDL son etiqueta→asociación, membresía→asignación y checklist→ítem. No existe cascada de tarjeta a dependencias ni SET NULL de historial. Tras retirar una tarjeta, futuras bajas de un miembro o etiqueta todavía pueden cambiar sus vínculos por cascada, como reconoce §5 ¶458. La aplicación debe aplicar la política de retención a este caso, en vez de prometer congelación completa de todas las asociaciones. [DDL](../../../database/schema.sql#L5) · [Evidencia de tablas](../rest-v2-evidence/06-database-schema.md)

## Migraciones estrictamente necesarias

| Cambio | Estado para el contrato evaluado | Suficiencia y riesgo |
| --- | --- | --- |
| Tabla sesiones | **Necesaria** para revocación persistente por sesión prometida en §2/§4. | Aclarar UUID de sesión, FK y NOT NULL de cuenta, timestamps obligatorios con expiración posterior a creación, revocación nullable, índice de usuario y limpieza controlada de expiradas. Guard valida sesión y vinculación sub/sid. No guardar bearer. |
| Snapshot de actor en historial | **Necesario si se conserva el nombre histórico** que exige EP-37; por tanto sí para V2.0 tal como está redactada. | Columna actor_nombre ≤120 y escritura en nuevas filas. La migración preserva las antiguas y debe marcar procedencia o permitir null histórico, sin fabricar evidencia. Si se aprueba mostrar nombre actual, no hace falta columna. |
| Privilegios efectivos | **Necesarios como configuración de despliegue**, aunque no cambien el modelo de datos. | Separar rol propietario/migración y app, eliminar permisos efectivos de UPDATE/DELETE/TRUNCATE sobre historial, comprobar permisos heredados, tablas y datos expuestos en roles de proveedor. No repetir schema.sql/seed.sql sobre una base con datos. |
| Foto, retiro, WIP, categorías, orden | **No requieren migración** con el alcance propuesto y el almacenamiento existente. | Validación, locks, errores y filtros en NestJS. Una precondición opaca de conjunto para selectores puede calcularse sobre datos actuales. Una versión persistente sería opcional. |
| Fecha edición, purga, datos de verificación de correo | **Condicionales**. Fuera de los 38 según el alcance vigente. | Solo si se aprueban funciones reservadas o requisitos nuevos. No ampliar ahora las migraciones. |

La propuesta de §6 tiene las dos piezas de datos necesarias, con correcciones H, O y U para ser suficiente. Ejecutar cambios solo en migraciones numeradas con pruebas y backup. La auditoría no realizó esas acciones.

## Cinco scripts revisados

| Script | Evidencia y límite |
| --- | --- |
| [schema.sql](../../../database/schema.sql) | 12 tablas y 18 FK; índices de vencimiento y tarjeta activa, constraints diferibles y trigger de tarjeta sustentan el diseño salvo sesión y snapshot. |
| [seed.sql](../../../database/seed.sql) | Fixtures con UUID estables, ejemplos activos/archivados/retirados y marcadores de contraseña no utilizables. Login debe rechazar los marcadores. |
| [examples.sql](../../../database/examples.sql) | Ejemplos transaccionales y rollback. Ilustra alta y desplazamiento con locks, pero no certifica WIP concurrente ni guarda una sesión. |
| [tests.sql](../../../database/tests.sql) | Casos para constraints, creator, claves compuestas, orden, retiro y cascadas. No hay pruebas de dos conexiones, historial append-only con rol real, revocación o migración. |
| [verify.sql](../../../database/verify.sql) | Inspecciona esquema y permisos, recuentos e inconsistencias en transacción de solo lectura. Mantener distinción entre 12 tablas base y tablas posteriores al migrar. No permite concluir por sí solo que Data API no expone datos. |

Comprobación estática. PostgreSQL local no estaba disponible y el e2e de NestJS inicializa el pool configurado, por lo que se excluyó. Mantener Session Pooler y verificación TLS en vez de añadir infraestructura. Una sola conexión de pool por transacción, liberada incluso tras error. [Reglas](04-security-and-business-rules.md)
