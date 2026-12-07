# Correspondencia PostgreSQL y frontend

La revisión es estática y se basa en [schema.sql](../../../database/schema.sql), [seed.sql](../../../database/seed.sql), [examples.sql](../../../database/examples.sql), [modelos y mocks](../../src/app), la [auditoría](../audit/README.md) y el [modelo relacional](rest-integration.md#postgresql-y-transacciones). El DDL usa UUID, restricciones estándar y gen_random_uuid de PostgreSQL moderno. No requiere extensiones propias de Supabase.

| Frontend | Tabla y relación | Diferencias para la API |
| --- | --- | --- |
| AuthMock y perfil | usuarios | ID UUID generado, nombre 120, correo 254 con unicidad por lower, foto TEXT opcional y registro TIMESTAMPTZ por defecto. El servidor debe normalizar y tratar password_hash como campo obligatorio y privado. |
| Board | tableros | Creador por FK a usuario, nombre obligatorio, creación por defecto y archivado false. La membresía inicial ADMIN se crea por operación, sin automatismo SQL. |
| BoardMembership | miembros_tablero | UUID propio y par usuario–tablero único. El CHECK exige ADMIN, MIEMBRO u OBSERVADOR y no ofrece rol predeterminado. |
| BoardList | listas | FK a tablero, posición no negativa y única por tablero, entero WIP positivo o NULL, archivada false. Carece de categoría semántica. |
| Card | tarjetas | FK a lista y posición no negativa. Título 200 obligatorio, descripción y vencimiento opcionales. Fechas de creación y actualización por defecto, sin actualización automática. Archivada false; el retiro del mock es una marca separada. Carece de prioridad y estado. |
| Etiquetas y vínculos | etiquetas, tarjetas_etiquetas | Etiqueta de tablero con nombre 80 y color 32. El mock limita color a hexadecimal; SQL acepta texto. El vínculo tiene PK compuesta, sin ID adicional. |
| Responsables | asignaciones | Relación entre membresía y tarjeta mediante par único, con ID propio y fecha por defecto. El mock representa IDs de membresía dentro de la tarjeta. |
| Checklist e ítems | checklists, items_checklist | Un checklist por tarjeta, nombre 120, ítems de texto no blanco y completado false. El orden de alta del mock carece de columna dedicada. |
| Comentarios | comentarios | FK a usuario y tarjeta, texto no blanco y fecha por defecto. El nombre visible se obtiene de la cuenta. |
| Actividad | historial | Autor y tablero obligatorios, tarjeta opcional, acción 50, detalle obligatorio y fecha por defecto. El nombre histórico del mock no tiene columna dedicada. |
| Búsqueda y métricas | Derivadas de las tablas anteriores | La vista consulta el tablero completo para WIP y métricas. El mock conserva el día de vencimiento como medianoche UTC. |

## Integridad y consultas

- Las 12 tablas tienen PK y el esquema define 17 FK. Las tablas referenciadas se crean primero. ON UPDATE es NO ACTION en todas las FK; ON DELETE también, salvo la cascada checklist–ítems. Las posiciones de lista y tarjeta usan restricciones UNIQUE diferibles. El índice de correo usa lower(correo), sin imponer recorte de espacios.
- Las FK por separado no garantizan que una etiqueta o membresía asignada pertenezca al tablero de la tarjeta. Tampoco garantizan coherencia tablero–tarjeta en historial, existencia de la membresía ADMIN del creador, ni límites WIP entre filas. Valide en cada mutación y considere restricciones compuestas o controles de integridad cuando se acuerde el modelo. Los VARCHAR obligatorios permiten cadenas vacías, a diferencia de las validaciones de nombre o título del mock.
- PK y UNIQUE ya cubren consultas por ID, correo normalizado, membresías por usuario, listas por tablero y tarjetas por lista y posición. PostgreSQL no indexa automáticamente el lado que referencia de una FK. Candidatos sujetos a EXPLAIN y cargas reales: miembros_tablero por id_tablero, asignaciones por id_tarjeta, tarjetas_etiquetas por id_etiqueta, etiquetas por id_tablero, items_checklist por id_checklist, comentarios por tarjeta y fecha e historial por tablero y fecha. Evalúe también índices de las FK usadas en retiros. Para búsquedas parciales, mida antes de incorporar índices especializados.
- El DDL no configura grants mínimos, RLS o inmutabilidad de historial. Los controles de exposición y cuentas de base se describen en [Supabase](supabase.md).
- El esquema y el seed son transaccionales y no idempotentes. El seed usa IDs fijos y un marcador de hash deliberadamente inválido. Los ejemplos dependen de esas referencias, emplean transacciones y bloqueos de ejemplo y terminan en ROLLBACK. La coherencia operacional queda por confirmar en una base aislada.

## Concurrencia propuesta

En cada alta o movimiento entrante, inicie una transacción en una sola conexión. Bloquee las listas involucradas por ID en orden estable, confirme tablero, estado y permisos, y cuente tarjetas activas después de adquirir el bloqueo. Si la ocupación de destino ya alcanza WIP, rechace sin cambios. Si hay cupo, actualice posiciones, tarjeta e historial en la misma transacción. Coordine las demás operaciones que cambien ocupación y la edición del límite con el mismo bloqueo. Para intercambiar posiciones, difiera las restricciones UNIQUE correspondientes dentro de la transacción. El reordenamiento interno no aumenta ocupación.

## Propuestas sujetas a aprobación

Una categoría semántica de lista facilita calcular Completadas y En curso y respeta los nombres personalizados, pero mover una tarjeta cambiaría implícitamente su clasificación y recategorizar una lista afectaría todas sus tarjetas. Un estado independiente de tarjeta hace explícitas las transiciones y desacopla la métrica de la distribución, a cambio de sincronización y nuevas reglas. Definir solo listas terminales es más simple para el conteo de completadas y deja En curso sin una clasificación general.

El retiro lógico conserva referencias y permite mantener historial; requiere acordar el estado y filtrar consultas. El borrado físico está bloqueado mientras existan referencias NO ACTION. Una alternativa es conservar un registro de auditoría independiente con identidad histórica, previa revisión de los requisitos de conservación y minimización de datos. No se propone una cascada que borre historial.

Las decisiones sobre roles, clasificación, fechas, prioridades, índices y eliminación se mantienen en el [registro central](pending-decisions.md).
