# KAN-25 · Gestión de miembros y roles

Desde un Kanban activo, los administradores pueden abrir **Miembros**. El diálogo consulta las membresías, incorpora cuentas registradas por correo, permite cambiar roles y solicita confirmación antes de retirar a una persona. Cancelar un cambio de rol o un retiro conserva la membresía. El creador conserva el rol ADMIN y no puede ser retirado.

## Referencias de Figma

| Prototipo | Escritorio · 1180 × 740 | Móvil · 390 × 844 |
| --- | --- | --- |
| 09 · Administrador | [9:2457](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2457) | [9:2521](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2521) |
| 22 · Observador | [9:4379](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4379) | [9:4425](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4425) |

Los cuatro frames se consultaron por MCP. El inventario no contiene un diálogo de membresías, así que se reutilizaron el diálogo, los campos y los botones del sistema de diseño. La vista Observador usa toda la anchura disponible para las columnas y oculta los controles de gestión y de alta de tarjetas. Conserva el cierre de sesión móvil. Desde KAN-32 puede buscar y filtrar dentro del tablero.

## Permisos de la simulación

El [esquema PostgreSQL](../../database/schema.sql) establece los tres roles y la unicidad del par usuario–tablero. El [README](../../README.md) reserva la administración para ADMIN, indica que MIEMBRO colabora según los permisos definidos y que OBSERVADOR solo lee. Los [ejemplos SQL](../../database/examples.sql) muestran colaboración de MIEMBRO en comentarios. El repositorio no contiene una matriz oficial más detallada. La siguiente tabla documenta los permisos que aplica esta fase a los flujos disponibles.

| Operación en el tablero compartido | ADMIN | MIEMBRO | OBSERVADOR |
| --- | --- | --- | --- |
| Ver el tablero en Mis tableros y abrirlo si está activo | Sí | Sí | Sí |
| Consultar listas activas y sus tarjetas | Sí | Sí | Sí |
| Buscar y filtrar tarjetas | Sí | Sí | Sí |
| [Consultar historial](search-filters-history.md) | Sí | —, provisional | —, provisional |
| Crear y editar título y descripción de tarjetas | Sí | Sí, provisional | — |
| Consultar responsables, vencimiento y prioridad | Sí | Sí | Sí |
| Modificar responsables, vencimiento y prioridad | Sí | — | — |
| Consultar etiquetas, checklist y comentarios | Sí | Sí | Sí |
| Gestionar y asociar etiquetas, y editar la estructura del checklist | Sí | — | — |
| Marcar ítems del checklist | Sí | Sí, provisional | — |
| Publicar comentarios | Sí | Sí | — |
| [Mover y reordenar tarjetas](drag-drop-wip.md) | Sí | —, provisional | — |
| Eliminar tarjetas con confirmación | Sí | — | — |
| Consultar listas archivadas del tablero activo | Sí | Sí | — |
| Renombrar, archivar y restaurar el tablero | Sí | — | — |
| Crear, editar, archivar y restaurar listas | Sí | — | — |
| Consultar miembros, incorporar, cambiar rol y retirar | Sí | — | — |
| Cambiar el rol o retirar al creador | — | — | — |

Crear un tablero propio está disponible para cualquier usuario autenticado y le asigna ADMIN en ese tablero. El perfil personal y el cierre de sesión siguen disponibles para los tres roles. En [KAN-28](cards.md) se habilita provisionalmente la creación y edición de tarjetas para MIEMBRO. La edición básica, el marcado de ítems y la restricción de movimiento de MIEMBRO quedan pendientes de aprobación. La política de colaboración de [KAN-31](cards.md#kan-31--etiquetas-checklist-y-comentarios) se aplica en la interfaz y en los servicios simulados.

## Datos y límites

- `models/board.ts` conserva los roles y el par de identificadores estables de cada membresía. `mocks/boards.mock.ts` es la única fuente de membresías y comprueba el rol y el estado activo en las operaciones del diálogo. `mocks/auth.mock.ts` resuelve las cuentas registradas por correo o ID y devuelve solo los datos de identificación necesarios.
- Los correos se recortan y se comparan sin distinción de mayúsculas. La membresía tiene un ID propio y referencia el ID del usuario, por lo que editar el correo o el nombre en Perfil conserva el acceso. El retiro revoca el acceso al tablero y desasigna esa membresía de las tarjetas. Reincorporar a la persona no restaura las asignaciones anteriores. Las listas siguen asociadas al mismo ID de tablero.
- `features/kanban/members/` contiene el diálogo y sus formularios. Las comprobaciones viven en los mocks y en la interfaz. Son demostraciones de autorización, sin protección de servidor, persistencia, invitaciones por correo ni API REST. Recargar borra los datos de la simulación.

## Pruebas

1. Registrar tres cuentas sin recargar. Con la primera, crear dos tableros y compartir uno con la segunda como MIEMBRO y con la tercera como OBSERVADOR.
2. Comprobar correo sin cuenta, membresía duplicada con mayúsculas, protección del creador y cancelación de un cambio de rol y de un retiro.
3. Iniciar sesión como MIEMBRO y OBSERVADOR. Confirmar que ven el tablero compartido y que el tablero privado queda fuera de su lista. Probar la navegación y el perfil.
4. Como ADMIN, ascender al miembro a ADMIN y confirmar el retiro del observador. Iniciar sesión con ambas cuentas y comprobar que los permisos y el acceso se actualizan.
5. Verificar la variante Observador a 1180 × 740 y 390 × 844. Las pruebas directas de los servicios cubren roles inválidos, intentos de escritura sin permiso, protección del creador, conservación de acceso tras editar el perfil y aislamiento entre tableros.
