# KAN-27 · Kanban y gestión de listas

Desde [Mis tableros](http://localhost:4200/boards), elige un tablero activo y pulsa **Abrir tablero**. La ruta Angular es `/boards/:boardId`. Si falta la sesión, redirige a `/login`. Con sesión, los IDs inexistentes, los tableros archivados y los tableros sin membresía redirigen a `/boards`.

## Referencias de Figma

| Diseño | Escritorio · 1180 × 740 | Móvil · 390 × 844 |
| --- | --- | --- |
| 09 · Administrador | [9:2457](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2457) | [9:2521](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2521) |
| 10 · Añadir lista | [9:2582](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2582) | [9:2662](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2662) |
| 11 · Editar lista | [9:2739](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2739) | [9:2824](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2824) |
| 13 · Archivar lista | [9:3049](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3049) | [9:3122](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3122) |
| 14 · Listas archivadas | [9:3192](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3192) | [9:3271](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3271) |

Los diez frames se consultaron mediante el MCP oficial. Se compararon la distribución y las medidas de cada estado renderizado con sus metadatos, junto con capturas representativas de Figma. En escritorio las listas se disponen en columnas y el botón de alta queda a la derecha. En móvil se apilan y las acciones quedan debajo. El cambio ocurre a 768 px. Los diálogos tienen un ancho de referencia de 450 o 324 px y se ajustan a la altura disponible.

## Modelo, alcance y decisiones

- `models/board-list.ts` representa el ID, tablero, nombre, posición, límite WIP y archivado de una lista. Se exige un nombre no vacío de hasta 120 caracteres. El WIP vacío se guarda como `null`. Los demás valores deben ser enteros positivos en el rango de PostgreSQL `INTEGER`. El valor 5 del prototipo aparece como ejemplo, sin imponerlo por defecto.
- `mocks/lists.mock.ts` conserva listas separadas por tablero. Al abrir un tablero por primera vez prepara tres listas de demostración. El [servicio de tarjetas](cards.md) carga sus tarjetas iniciales y administra las altas, ediciones y retiros. Las listas que se crean después comienzan vacías. Crear asigna la siguiente posición después de todas las listas, incluidas las archivadas. Archivar o restaurar conserva la posición y los datos.
- `features/kanban/` reúne la vista, el formulario reactivo y los diálogos. Reutiliza navegación, perfil y diálogo. Seleccionar el título de una lista determina el destino de **Editar lista** y muestra su acción **Archivar lista**. El diálogo de archivadas incorpora **Cerrar** y permite restaurar cada lista directamente, como en Figma.
- La sesión de demostración y la membresía restringen el acceso al tablero. El servicio exige rol `ADMIN` para modificar listas. Estas comprobaciones y el almacenamiento solo operan en memoria. La recarga reinicia los datos.
- Los colores de lista aparecen inactivos porque el esquema no tiene ese campo. El botón Miembros abre la [gestión de membresías](members.md) con rol ADMIN. El botón [Métricas](metrics.md) muestra el total y la distribución de tarjetas activas para ADMIN, con independencia de los filtros. [KAN-32](search-filters-history.md) habilita búsqueda, filtros y el historial de solo lectura para ADMIN. El rol del tablero determina las acciones de tarjetas disponibles. Los [selectores de tarjeta](cards.md#kan-30--detalles-responsables-y-vencimientos) permiten al administrador configurar responsables, vencimiento y prioridad. El resto de los roles puede consultar esos datos. [KAN-29](drag-drop-wip.md) permite mover y reordenar con el asa o el diálogo y bloquea nuevas incorporaciones al alcanzar el WIP. El tablero de escritorio permite desplazar horizontalmente las columnas adicionales. El contrato REST, la autorización real y la persistencia corresponden a la futura integración.

Desde KAN-31, las tarjetas muestran las etiquetas asociadas con su color. El diálogo de detalles reúne [etiquetas, checklist y comentarios](cards.md#kan-31--etiquetas-checklist-y-comentarios). Archivar una lista oculta esos datos de sus tarjetas hasta que se restaura.

## Pruebas realizadas

1. Abrir un tablero activo y volver a Mis tableros. Comprobar la redirección sin sesión y el rechazo de tableros ajenos, inexistentes o archivados mediante el guard y los servicios.
2. Crear y editar listas. Rechazar nombre vacío, WIP cero, negativo, decimal o fuera de rango. Guardar un WIP válido y limpiar el límite al editar.
3. Cancelar edición y archivado, confirmar archivo, consultar archivadas y restaurar. Archivar todas las listas para comprobar el estado vacío.
4. Crear dos tableros, editar una lista y comprobar que el cambio se conserva al volver al tablero, mientras el segundo mantiene sus datos propios. Verificar que el mock rechaza mutaciones de otra cuenta.
5. Probar los cinco estados en escritorio y móvil, incluida la navegación por teclado, Escape, la apertura del perfil y la ausencia de desbordamiento horizontal. Repetir registro, inicio de sesión y creación de tableros.
