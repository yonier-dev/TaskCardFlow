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

- `models/card.ts` representa el ID, la lista, el título, la descripción, la posición, las fechas y el estado de archivado del [esquema](../../database/schema.sql). El título se recorta y admite de 1 a 200 caracteres. La descripción es opcional. Los vencimientos, prioridades y responsables se gestionan en el flujo KAN-30 descrito más abajo.
- `mocks/cards.mock.ts` es la fuente de tarjetas por tablero. Verifica la membresía, la lista activa y la coincidencia del ID de tarjeta con su lista y tablero. El alta añade al final de la lista y conserva las posiciones existentes. Si una lista se archiva, sus tarjetas quedan ocultas y vuelven con los mismos IDs cuando se restaura.
- Las tarjetas iniciales se crean como datos funcionales de demostración una vez por tablero. Las tarjetas iniciales conservan la prioridad Alta o Media de la referencia. Las tarjetas nuevas empiezan sin prioridad hasta que un administrador seleccione una.
- `features/kanban/cards/` reutiliza el diálogo compartido para alta, edición y eliminación, y emplea formularios reactivos. El campo de título recibe foco al abrir un formulario. En la confirmación, el foco inicial está en Cancelar y al eliminar vuelve a la lista.

| Operación sobre tarjetas | ADMIN | MIEMBRO | OBSERVADOR |
| --- | --- | --- | --- |
| Consultar tarjetas de listas activas | Sí | Sí | Sí |
| Crear y editar título y descripción | Sí | Sí, provisional | — |
| Eliminar con confirmación | Sí | — | — |

El repositorio sigue sin una matriz oficial detallada para MIEMBRO. Permitir crear y editar en el tablero compartido y reservar el retiro a ADMIN es una decisión provisional pendiente de aprobación. La autorización se comprueba en el mock y en la interfaz.

## Eliminación provisional

El [README](../../README.md) recoge la tensión entre RF-05 y CU-16, que requieren eliminación, y RN-05, que exige historial inmutable. El historial del esquema referencia la tarjeta con `NO ACTION`. El mock marca la tarjeta como retirada, conserva su ID y posición y deja de mostrarla. El archivado de listas y tarjetas se mantiene como estado distinto. [KAN-32](search-filters-history.md) conserva las actividades tras el retiro simulado. El borrado del backend queda pendiente.

## Verificación y pendientes

- En el navegador se verificaron altas en dos listas, edición, título en blanco, cancelación y confirmación de eliminación, foco de retorno, lista vacía, aislamiento entre tableros y conservación después de archivar y restaurar una lista.
- Con tres cuentas se comprobó la edición y creación como MIEMBRO, la ausencia de eliminación para ese rol y la vista de solo lectura del OBSERVADOR. Las pruebas directas del mock rechazaron operaciones desde tableros o listas ajenos, sin membresía, sobre listas archivadas y con títulos inválidos. También comprobaron IDs estables y posiciones sin reutilización después de retirar una tarjeta.
- Se repitieron registro, inicio de sesión, acceso al perfil, creación de tableros y asignación de membresía. Se verificaron los tamaños de referencia sin desbordamiento horizontal.
- Quedan pendientes métricas y API REST. Los datos se reinician al recargar.

## KAN-30 · Detalles, responsables y vencimientos

| Diseño | Escritorio · 1180 × 740 | Móvil · 390 × 844 |
| --- | --- | --- |
| 15 · Selectores de tarjeta | [9:3347](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3347) | [9:3432](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3432) |
| 09 · Administrador | [9:2457](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2457) | [9:2521](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2521) |
| 22 · Observador | [9:4379](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4379) | [9:4425](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4425) |

El límite Starter impidió obtener metadatos nuevos y capturas de Selectores. Se reutilizaron los metadatos de las capas 9:3412 y 9:3494 y las referencias anteriores de Administrador y Observador. Se verificaron los anchos de 450 y 324 px, los desplazamientos de 205 y 222 px y el orden de controles. En el navegador, el panel sin responsables seleccionados midió aproximadamente 379 px de alto frente a 377 px del prototipo. No se pudo verificar con una captura nueva la apariencia exacta de los controles nativos ni el estado visual original del selector desplegado. KAN-31 habilita el campo Etiqueta. Cancelar, la retirada individual de responsables y el botón Quitar fecha completan el flujo.

### Comportamiento y permisos

- En un Kanban activo, pulsa el título de una tarjeta. ADMIN y MIEMBRO conservan la edición básica de título y descripción. OBSERVADOR abre los detalles en solo lectura. Todos los miembros del tablero pueden consultar los selectores guardados.
- Como ADMIN, abre **Selectores de tarjeta**. Añade responsables con el desplegable y quítalos de forma individual. Selecciona una fecha o usa **Quitar fecha**. Para prioridad se usan los tres valores del frame, **Baja**, **Media** y **Alta**. El esquema vigente carece de una columna de prioridad, por lo que estos valores viven en el mock.
- **Aplicar** guarda únicamente los selectores y vuelve al formulario básico. Los cambios pendientes de título y descripción siguen en borrador hasta pulsar **Guardar**. **Cancelar** en Selectores descarta el borrador de selectores y vuelve a la tarjeta. Esta separación conserva título, descripción, identidad y posición al aplicar.
- `asignaciones` referencia `id_miembro` y `id_tarjeta` con unicidad del par. Eso permite varios responsables por tarjeta con una asignación por membresía. El mock distingue el ID de la cuenta del ID de cada membresía, rechaza responsables ajenos y quita sus asignaciones al retirar al integrante. Si se reincorpora, la membresía nueva no recupera las asignaciones anteriores.
- El esquema permite vencimiento nulo y guarda instantes `TIMESTAMPTZ`. La interfaz actual trabaja con un día de calendario y el mock lo guarda a medianoche UTC, sin desplazar el día al mostrarlo en otra zona. Se permite un día pasado y se rechazan fechas imposibles. El equipo aún debe definir la semántica de hora y zona para la API futura.

### Pruebas realizadas

En el navegador se verificaron la apertura, la asignación de dos responsables, la opción duplicada deshabilitada, la desasignación, el vencimiento seleccionado, modificado y retirado, el cambio de prioridad y la cancelación. También se verificaron el archivo y restauración de una lista con selectores, el retiro de un integrante asignado, la edición básica de MIEMBRO y la consulta de OBSERVADOR sin Guardar. Las pruebas de servicios cubrieron duplicados, responsables ajenos, cruce de tableros y listas, fechas imposibles, estabilidad de identidad y posición, y la reincorporación sin recuperar asignaciones anteriores. Los datos siguen en memoria y la integración REST queda pendiente.

## KAN-31 · Etiquetas, checklist y comentarios

Se reutilizaron las referencias de Selectores (9:3347 y 9:3432), Administrador (9:2457 y 9:2521) y Observador (9:4379 y 9:4425) de la tabla anterior. El control Etiqueta sigue la posición del diseño 15. El catálogo, el checklist y los comentarios usan el diálogo y los estilos compartidos. El inventario carece de frames específicos para estas vistas y se trabajó con los metadatos previos de Figma.

- Las etiquetas pertenecen al tablero. Los nombres admiten hasta 80 caracteres y el selector de color usa hexadecimal de seis dígitos. ADMIN crea, edita y elimina etiquetas del catálogo, y asocia varias a una tarjeta mediante **Aplicar**. **Cancelar** descarta las asociaciones en borrador. Cada cambio del catálogo se confirma por separado. Eliminar una etiqueta retira sus asociaciones del tablero.
- Cada tarjeta admite un checklist. ADMIN cambia el nombre y añade, edita o elimina ítems. El progreso se calcula con los ítems completados. Se muestran en orden de alta, ya que el esquema carece de posición. La eliminación del checklist requiere confirmación y elimina sus ítems.
- ADMIN y MIEMBRO pueden marcar y desmarcar ítems y publicar comentarios con texto, autor de la sesión y fecha local. El permiso de marcado de MIEMBRO es provisional. Todos los roles pueden consultar. La edición y eliminación de comentarios quedan pendientes de definición.
- Los modelos están en `models/card-collaboration.ts`. `LabelsMock` mantiene el catálogo por tablero, `CardsMock` guarda las asociaciones y `CardActivityMock` conserva los checklists y comentarios por tarjeta. Los servicios verifican sesión, rol y pertenencia a un tablero, lista y tarjeta activos. Archivar y restaurar una lista conserva su actividad. Recargar reinicia el mock.

Las pruebas de navegador verificaron creación y edición de etiquetas, selección múltiple, desasociación, checklist, progreso, cancelación y confirmación de eliminación de ítems, publicación con autor, navegación por teclado y el ajuste del diálogo a 1180 × 740 y 390 × 844. También se verificaron en el navegador la restauración de actividad, el marcado y la publicación como MIEMBRO y la consulta de solo lectura como OBSERVADOR. Las pruebas directas de servicios cubrieron los tres roles, unicidad, aislamiento entre tableros y tarjetas y conservación al archivar y restaurar.

[KAN-29](drag-drop-wip.md) valida el WIP al crear o trasladar tarjetas. Los movimientos conservan el identificador y las relaciones de la tarjeta.
