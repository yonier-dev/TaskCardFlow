# KAN-28 · Gestión de tarjetas

Abre un tablero activo desde [Mis tableros](http://localhost:4200/boards). Usa **+ Añadir tarjeta** en la lista de destino. Pulsa el título para editar y, como administrador, usa **×** para abrir la confirmación de eliminación. Los cambios confirmados aparecen inmediatamente. Cancelar o pulsar Escape descarta el borrador.

## Referencias de Figma

| Diseño | Escritorio · 1180 × 740 | Móvil · 390 × 844 |
| --- | --- | --- |
| 09 · Administrador | [9:2457](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2457) | [9:2521](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2521) |
| 12 · Eliminar tarjeta | [9:2906](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2906) | [9:2979](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2979) |
| 22 · Observador | [9:4379](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4379) | [9:4425](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4425) |

Se recuperaron los metadatos de los seis frames. El límite Starter impidió obtener capturas nuevas de eliminación. El diálogo renderizado se contrastó con el texto y la geometría del frame 12. En reposo mide 450 × 147 px en escritorio y 324 × 147 px en móvil. Crear y editar no tienen un frame específico en el inventario. Sus formularios reutilizan el diálogo, los campos y los botones del sistema de diseño.

## Modelo y permisos

- `models/card.ts` representa el ID, la lista, el título, la descripción, la posición, las fechas y el estado de archivado del [esquema](../../database/schema.sql). El título se recorta y admite de 1 a 200 caracteres. La descripción es opcional. Los vencimientos y demás detalles ampliados quedan fuera de este flujo.
- `mocks/cards.mock.ts` es la fuente de tarjetas por tablero. Verifica la membresía, la lista activa y la coincidencia del ID de tarjeta con su lista y tablero. El alta añade al final de la lista y conserva las posiciones existentes. Si una lista se archiva, sus tarjetas quedan ocultas y vuelven con los mismos IDs cuando se restaura.
- Las tarjetas iniciales se crean como datos funcionales de demostración una vez por tablero. Las prioridades Alta/Media de esos ejemplos son de presentación para conservar la referencia visual. Las tarjetas nuevas no reciben una prioridad ni hay un control para cambiarla.
- `features/kanban/cards/` reutiliza el diálogo compartido para alta, edición y eliminación, y emplea formularios reactivos. El campo de título recibe foco al abrir un formulario. En la confirmación, el foco inicial está en Cancelar y al eliminar vuelve a la lista.

| Operación sobre tarjetas | ADMIN | MIEMBRO | OBSERVADOR |
| --- | --- | --- | --- |
| Consultar tarjetas de listas activas | Sí | Sí | Sí |
| Crear y editar título y descripción | Sí | Sí, provisional | — |
| Eliminar con confirmación | Sí | — | — |

El repositorio sigue sin una matriz oficial detallada para MIEMBRO. Permitir crear y editar en el tablero compartido y reservar el retiro a ADMIN es una decisión provisional pendiente de aprobación. La autorización se comprueba en el mock y en la interfaz.

## Eliminación provisional

El [README](../../README.md) recoge la tensión entre RF-05 y CU-16, que requieren eliminación, y RN-05, que exige historial inmutable. El historial del esquema referencia la tarjeta con `NO ACTION`. El mock marca la tarjeta como retirada, conserva su ID y posición y deja de mostrarla. El archivado de listas y tarjetas se mantiene como estado distinto. Este comportamiento no define el borrado del backend ni implementa el historial.

## Verificación y pendientes

- En el navegador se verificaron altas en dos listas, edición, título en blanco, cancelación y confirmación de eliminación, foco de retorno, lista vacía, aislamiento entre tableros y conservación después de archivar y restaurar una lista.
- Con tres cuentas se comprobó la edición y creación como MIEMBRO, la ausencia de eliminación para ese rol y la vista de solo lectura del OBSERVADOR. Las pruebas directas del mock rechazaron operaciones desde tableros o listas ajenos, sin membresía, sobre listas archivadas y con títulos inválidos. También comprobaron IDs estables y posiciones sin reutilización después de retirar una tarjeta.
- Se repitieron registro, inicio de sesión, acceso al perfil, creación de tableros y asignación de membresía. Se verificaron los tamaños de referencia sin desbordamiento horizontal.
- Quedan pendientes drag and drop, aplicación del WIP, detalles ampliados, etiquetas, checklist, comentarios, búsqueda, filtros, historial, métricas y API REST. Los datos se reinician al recargar.
