# KAN-32 · Búsqueda, filtros e historial

| Figma | Escritorio · 1180 × 740 | Móvil · 390 × 844 |
| --- | --- | --- |
| 17 · Búsqueda y filtros | [9:3653](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3653) | [9:3692](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3692) |
| 18 · Historial | [9:3723](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3723) | [9:3799](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3799) |
| 09 · Administrador | [9:2457](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2457) | [9:2521](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2521) |
| 22 · Observador | [9:4379](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4379) | [9:4425](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4425) |

Se revisaron las capturas MCP de los diseños 17 y 18 en ambos tamaños y se reutilizaron los metadatos de 09 y 22. El estado «Sin coincidencias» conserva el panel con la acción de limpieza. El historial reutiliza el diálogo compartido, con ancho de referencia de 440 px en escritorio y 324 px en móvil. Se añadieron **Prioridad**, un botón **Cerrar** y fechas absolutas con hora local para completar la interacción. Las capturas muestran estados concretos con datos ilustrativos. La altura del historial se adapta a la cantidad de registros.

## Búsqueda y filtros

- `card-search.ts` filtra por texto en el título o la descripción, sin distinguir mayúsculas. Recorta los extremos y agrupa los espacios consecutivos. Los resultados se recalculan al cambiar los criterios o los datos visibles.
- Los tres roles pueden filtrar por responsables, etiquetas, prioridad y vencimiento. La combinación provisional usa OR dentro de cada categoría y AND entre categorías y con la búsqueda. Vencimiento agrupa por día de calendario, usando hoy, anteriores, posteriores o sin fecha.
- El estado de los criterios pertenece al tablero actual y se limpia al cambiar de tablero. Se calculan los resultados sobre una proyección de tarjetas activas. El WIP se obtiene de la colección completa y las posiciones se conservan. Quitar un criterio actualiza la vista. Si se elimina una etiqueta o se retira una membresía, su criterio deja de aplicarse. **Limpiar filtros** restablece también la búsqueda.
- Con criterios activos, tanto el arrastre como el diálogo de movimiento se pausan para evitar destinos ambiguos. Los controles vuelven a estar disponibles al limpiar los criterios y conservan las validaciones de KAN-29.

## Historial

`HistoryMock` guarda registros en memoria por tablero. Cada evento tiene identificador, usuario autor de la sesión, tablero, tarjeta opcional, acción, detalle y fecha ISO. El nombre del autor y las referencias legibles se guardan en el momento de la operación. El diálogo muestra primero los cambios más recientes, incluido el orden de registro cuando dos comparten la misma marca de tiempo. Cerrar devuelve el foco al botón y conserva los criterios.

| Entidad | Operaciones registradas |
| --- | --- |
| Tablero | Crear, renombrar, archivar y restaurar. |
| Membresía | Incorporar, cambiar el rol y retirar. |
| Lista | Crear, editar, archivar y restaurar. |
| Tarjeta | Crear, editar, mover, reordenar y retirar. |
| Selectores | Actualizar responsables, etiquetas asociadas, vencimiento y prioridad. Un guardado genera un registro con los campos modificados. |
| Catálogo de etiquetas | Crear, editar y eliminar. |
| Checklist | Crear, renombrar, eliminar y añadir, editar, marcar, desmarcar o retirar ítems. |
| Comentario | Publicar. Se registra la acción sobre la tarjeta sin copiar el mensaje. |

Los servicios registran tras aplicar cambios válidos. El contenido de comentarios, las descripciones, los correos y las credenciales quedan fuera del detalle. Los datos iniciales, los guardados idénticos, los rechazos y las cancelaciones quedan fuera del historial. Quitar una etiqueta o una membresía registra una sola acción, incluidos sus efectos sobre las asociaciones. La consulta se autoriza desde `BoardsMock.historyFor` para ADMIN de un tablero activo como decisión provisional.

Los registros sobreviven al archivo de listas y al retiro simulado de tarjetas durante la sesión. En PostgreSQL, la relación de historial con tarjeta usa `NO ACTION`, de modo que el borrado físico de una tarjeta referenciada requiere una decisión aparte. La futura API deberá aplicar los permisos y guardar la actividad en la misma transacción que el cambio. El frontend mantiene la simulación en memoria.

## Validación

- Navegador a 1180 × 740 y 390 × 844. Búsqueda por título y descripción, normalización de espacios y mayúsculas, combinación de prioridades, estado sin coincidencias, conteo WIP, pausa y reactivación de movimiento, historial con autor y fecha, apertura y cierre con teclado, conservación de criterios, alta y movimiento desde Kanban, y aislamiento al cambiar de tablero. Se midió el diálogo a 440 y 324 px, sin desbordamiento horizontal de la página en esos tamaños.
- Pruebas directas de servicios con tres cuentas. Operaciones de tableros, membresías, listas, tarjetas, selectores, etiquetas, checklist y comentarios. Se comprobaron la unicidad, el orden, el aislamiento, los roles, los rechazos por WIP, los guardados sin cambios y la conservación del historial después de retirar una tarjeta. Se probó la semántica OR/AND sobre los datos de los servicios, la estabilidad de posiciones y la conservación del historial al archivar y restaurar listas. En la revisión del navegador se verificaron los tres roles, el filtro por vencimiento y la retirada automática de criterios al eliminar una etiqueta o una membresía.
- Compilación Angular y revisión con `git diff --check`.
