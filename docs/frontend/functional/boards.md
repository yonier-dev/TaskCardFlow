# Tableros

**Mis tableros** (`/boards`) reúne los tableros propios y compartidos de la cuenta autenticada. Los filtros **Activos** y **Archivados** cambian el conjunto visible. La selección identifica el tablero al que se aplican las acciones de la barra. **Abrir tablero** navega al [Kanban](kanban.md) de un tablero activo.

| Acción | Comportamiento |
| --- | --- |
| Crear | Cualquier cuenta autenticada puede crear un tablero. La operación genera un ID y una membresía ADMIN para el creador. Una cuenta nueva empieza sin tableros. |
| Editar | ADMIN puede renombrar un tablero activo. El nombre es obligatorio tras recortar espacios y admite hasta 120 caracteres. |
| Archivar | ADMIN confirma el archivo para mover el tablero a **Archivados**. Sus listas, tarjetas, miembros e historial conservan sus referencias. |
| Restaurar | ADMIN confirma la restauración desde **Archivados**. El tablero vuelve a **Activos**. |

**Cancelar** o Escape cierra un diálogo sin aplicar el borrador. Cuando no hay tableros para el filtro seleccionado, la vista muestra un estado vacío. El texto **Tablero Kanban** es descriptivo y no se guarda como atributo del tablero. El archivado es la operación disponible para retirar un tablero de la vista activa.

[Boards](../../../frontend/src/app/features/boards) usa formularios reactivos. En Demo consume [BoardsMock](../../../frontend/src/app/mocks/boards.mock.ts). En REST, inventario, alta, nombre, archivo y restauración se ejecutan en el servidor, que valida la membresía y el rol. El alta real comienza sin listas ni tarjetas. Un enlace directo a un tablero archivado, inexistente o ajeno devuelve al usuario autenticado a **Mis tableros**. Los accesos compartidos se administran desde [Miembros](members.md), y el [perfil](profile.md) se puede abrir en modo Demo. Consulte la [evidencia REST](../../integration/kan-33/02-boards-members.md).

Los diseños 03 a 08 del [inventario](../design/figma-frames.json) sirven como referencia visual.
