# Miembros y permisos

ADMIN puede abrir **Miembros** en un tablero activo. El diálogo admite incorporar una cuenta registrada por correo, cambiar su rol y retirar a un miembro con confirmación. La búsqueda de la cuenta recorta espacios y compara el correo sin distinguir mayúsculas. Se rechazan cuentas inexistentes, roles inválidos y membresías duplicadas. Cancelar conserva el rol o la membresía anterior. El creador permanece como ADMIN y está protegido contra el retiro y los cambios de rol.

Una membresía tiene un ID propio y referencia el par tablero–usuario. Esto permite conservar el acceso cuando cambia el nombre o el correo de la cuenta. Retirar a un integrante revoca el acceso y elimina sus asignaciones a tarjetas. Una reincorporación crea una membresía nueva sin recuperar las asignaciones previas.

En REST, el padrón se solicita al abrir el diálogo con rol ADMIN confirmado por el contexto del tablero. Las rutas de edición y retiro usan el UUID de usuario. La autodegradación cierra la gestión; el autorretiro devuelve a Mis tableros. Las asignaciones se actualizan al volver a leer Kanban. [Alcance y evidencia de ST-02](../../integration/kan-33/02-boards-members.md)

## Matriz de acceso de la simulación

| Operación en el tablero compartido | ADMIN | MIEMBRO | OBSERVADOR |
| --- | --- | --- | --- |
| Ver el tablero en Mis tableros y abrirlo si está activo | Sí | Sí | Sí |
| Consultar listas activas y sus tarjetas | Sí | Sí | Sí |
| Buscar y filtrar tarjetas | Sí | Sí | Sí |
| Consultar [historial](search-filters-history.md) y [métricas](metrics.md) | Sí¹ | —¹ | —¹ |
| Crear y editar título y descripción de tarjetas | Sí | Sí¹ | — |
| Consultar responsables, vencimiento y prioridad | Sí | Sí | Sí |
| Modificar responsables, vencimiento y prioridad | Sí | — | — |
| Consultar etiquetas, checklist y comentarios | Sí | Sí | Sí |
| Gestionar y asociar etiquetas, y editar la estructura del checklist | Sí¹ | —¹ | — |
| Marcar ítems del checklist | Sí | Sí¹ | — |
| Publicar comentarios | Sí | Sí | — |
| [Mover y reordenar tarjetas](drag-drop-wip.md) | Sí | —¹ | — |
| Eliminar tarjetas con confirmación | Sí | — | — |
| Consultar listas archivadas del tablero activo | Sí | Sí | — |
| Renombrar, archivar y restaurar el tablero | Sí | — | — |
| Crear, editar, archivar y restaurar listas | Sí | — | — |
| Consultar miembros, incorporar, cambiar rol y retirar | Sí | — | — |
| Cambiar el rol o retirar al creador | — | — | — |

¹ Política provisional de la implementación. Consulte [decisiones pendientes](../../integration/pending-decisions.md#decisiones-de-negocio). El acceso compartido se evalúa por tablero. Toda cuenta autenticada puede crear tableros propios y editar su perfil.

La interfaz y [BoardsMock](../../../frontend/src/app/mocks/boards.mock.ts) validan el estado activo y el permiso para las operaciones del diálogo [Members](../../../frontend/src/app/features/kanban/members). Los roles y la unicidad de la membresía proceden del [esquema SQL](../../../database/schema.sql). La interfaz Observador muestra Kanban en solo lectura. Los diseños 09 y 22 del [inventario](../design/figma-frames.json) sirven como referencia visual.
