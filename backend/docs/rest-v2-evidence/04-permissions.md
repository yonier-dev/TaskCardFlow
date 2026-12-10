# Permisos efectivos por campo y acción

A = ADMIN, M = MIEMBRO, O = OBSERVADOR. Se requiere sesión para toda operación no pública. Los roles pertenecen al tablero, no a la cuenta. En UI, las limitaciones se aplican al renderizado y eventos. En mocks, la barrera principal es activeBoard y, para hijos, activeList/activeCard. No hay autorización REST implementada. El DDL fija integridad referencial y valores, sin conceder permisos de negocio.

| Acción/campo | A | M | O | Precondición y límites observados |
| --- | --- | --- | --- | --- |
| Registro/ingreso | Sí | Sí | Sí | Públicos, ningún rol global. |
| Cierre, lectura/edición de perfil, foto y cambio de contraseña | Sí | Sí | Sí | Identidad propia de sesión. El mock no pide contraseña para cambiar correo. |
| Crear tablero/listar pertenencias | Sí | Sí | Sí | Cualquier sesión; quien crea se vuelve ADMIN. Los archivados siguen en el inventario por membresía. |
| Renombrar tablero | Sí | No | No | Se exige tablero no archivado. |
| Archivar/restaurar tablero | Sí | No | No | Estado distinto del deseado. |
| Entrar al Kanban, leer tarjetas/listas activas y consultar WIP | Sí | Sí | Sí | Tablero activo, pertenencia; lectura de tarjetas solo de listas activas y nunca archivadas/retiradas. |
| Ver listas archivadas | Sí | Sí | No | M abre el diálogo de archivadas pero carece de permiso de restauración. |
| Miembros gestión con correo, añadir, cambiar rol y retirar | Sí | No | No | Tablero activo; no degradar/retirar creador. Otros ADMIN sí pueden ser objetivo. |
| Directorio mínimo de personas y etiquetas | Sí | Sí | Sí | Tablero activo. Personas id, userId y nombre; lista incluye observadores como candidatos. |
| Crear/editar listas, nombre y WIP | Sí | No | No | Editar solo activa. Inicialización demo también A. |
| Archivar/restaurar lista | Sí | No | No | Tablero activo y estado opuesto al deseado. |
| Crear y editar texto de tarjeta | Sí | Sí | No | Título y descripción; lista activa, visible y cupo en alta. |
| Retirar tarjeta | Sí | No | No | Diálogo confirma; objetivo activo. |
| Trasladar u ordenar tarjeta | Sí | No | No | Origen y destino activos del mismo tablero; filtro activo bloquea UI. |
| Selectores de tarjeta: fecha, prioridad, responsables y vínculos de etiquetas | Sí | No | No | Tarjeta activa. Comprueba todo el conjunto de datos antes de guardar. |
| Crear/editar/eliminar etiqueta del catálogo | Sí | No | No | Tablero activo. |
| Consultar checklist y comentarios | Sí | Sí | Sí | Tarjeta activa, contexto coherente. |
| Crear, renombrar, eliminar checklist | Sí | No | No | A través de CardActivity; a lo sumo uno por tarjeta. |
| Añadir, editar descripción y eliminar ítem | Sí | No | No | Checklist y tarjeta activos. |
| Marcar/desmarcar ítem | Sí | Sí | No | Cambio del estado booleano. |
| Publicar comentario | Sí | Sí | No | Autor deriva de AuthMock.user. |
| Buscar y filtrar Kanban | Sí | Sí | Sí | Se opera en la proyección local autorizada; no hay filtro de archivadas en tarjetas. |
| Historial y métricas del tablero | Sí | No | No | Tablero activo. |
| Orden de listas, archivar/restaurar tarjeta, editar/borrar comentarios e historial por tarjeta | — | — | — | Operaciones sin control ni flujo Angular comprobado. |

`HistoryMock.entries` y los métodos de búsqueda de cuentas son utilidades internas sin guard propio. `BoardsMock.historyFor`, `membersFor` y `peopleForCards` son los puntos de entrada que limitan sus vistas. `HistoryMock.record` requiere usuario pero no valida la pertenencia por sí solo. El backend tendrá que verificar el recurso hijo por relación hasta tablero, vigencia de la membresía y rol actuales, y proteger las proyecciones de datos. El uso directo de un mock no constituye un permiso público. [Mock de tableros](../../../frontend/src/app/mocks/boards.mock.ts) · [Tarjetas](../../../frontend/src/app/mocks/cards.mock.ts) · [Actividad](../../../frontend/src/app/mocks/card-activity.mock.ts) · [Listas](../../../frontend/src/app/mocks/lists.mock.ts)

Las divergencias frente a V1.1 y la procedencia provisional constan en [brechas](09-gaps-and-decisions.md). Los controles por estado y casos de carrera constan en [reglas](05-business-rules.md).
