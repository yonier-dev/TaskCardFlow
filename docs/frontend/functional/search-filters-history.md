# Búsqueda, filtros e historial

La búsqueda compara texto en título y descripción de tarjetas activas. Ignora diferencias entre mayúsculas y minúsculas, recorta extremos y reduce espacios consecutivos. Los filtros admiten responsables, etiquetas, prioridad y vencimiento. Este último agrupa por día de calendario en vencidas, hoy, próximas y sin fecha.

Dentro de una categoría se aceptan coincidencias con cualquiera de los valores seleccionados (OR). Entre categorías y búsqueda se exige coincidencia de todos los criterios activos (AND). **Limpiar filtros** reinicia también la búsqueda. Quitar un filtro por categoría devuelve el foco a su control. Si se elimina una etiqueta o se retira una membresía, se descarta el criterio obsoleto. El estado se reinicia al cambiar de tablero.

**Sin coincidencias** ofrece regresar al conjunto original. La proyección de resultados no escribe en las tarjetas. La ocupación WIP y las métricas cuentan las tarjetas activas ocultas por el filtro. Los criterios activos pausan el [movimiento](drag-drop-wip.md).

## Historial del tablero

ADMIN puede consultar **Historial** desde un tablero activo. Cada evento guarda identificador, autor de la sesión, nombre del autor en el momento de la acción, tablero, tarjeta opcional, acción, detalle y fecha ISO. El diálogo ordena del más reciente al más antiguo y muestra fecha y hora local. Los eventos con la misma marca temporal conservan el orden de registro más reciente primero. Cerrar conserva el tablero y los criterios.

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

Los servicios registran cambios confirmados. Las operaciones rechazadas, las inicializaciones de demostración, las cancelaciones y los guardados sin cambios quedan fuera del registro. La eliminación de una etiqueta o de una membresía genera un solo evento aunque quite varias asociaciones. Los detalles excluyen credenciales, correos, descripciones y contenido de comentarios. El registro en memoria conserva los eventos después de archivar listas o retirar tarjetas.

En REST, **Historial** consulta EP-37 al abrir, conserva el orden del servidor y muestra «Nombre histórico no disponible» para un actor legado con nombre null. En Demo el historial sigue en memoria.

[card-search.ts](../../../frontend/src/app/features/kanban/card-search.ts) calcula la proyección. [HistoryMock](../../../frontend/src/app/mocks/history.mock.ts) guarda eventos y `BoardsMock.historyFor` valida la consulta. Los diseños 17 y 18 del [inventario](../design/figma-frames.json) son sus referencias visuales. Las decisiones de permisos y persistencia están en el [registro central](../../integration/pending-decisions.md).
