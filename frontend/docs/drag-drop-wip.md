# KAN-29 · Movimiento de tarjetas y límites WIP

| Figma | Escritorio | Móvil |
| --- | --- | --- |
| 09 · Administrador | [9:2457](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2457) | [9:2521](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-2521) |
| 16 · Límite de trabajo en curso | [9:3514](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3514) | [9:3585](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3585) |
| 22 · Observador | [9:4379](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4379) | [9:4425](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-4425) |

Los metadatos previos de Figma muestran el texto «Límite alcanzado» debajo de la lista en ambas variantes. El aviso usa el color de error del sistema de diseño. El asa y el diálogo reutilizan los controles existentes. La comprobación se basó en los metadatos, sin comparación con capturas nuevas de Figma.

## Interacción y permisos

- ADMIN puede arrastrar una tarjeta desde el asa ↕. La mitad superior o inferior de una tarjeta indica si se insertará antes o después. Soltar sobre el encabezado, el espacio libre o una lista vacía la coloca al final. El borde marca los destinos y distingue una lista llena.
- Escape, soltar fuera del tablero o perder la captura del puntero descartan el arrastre. La edición y la eliminación conservan sus botones independientes. En escritorio se pueden desplazar horizontalmente las columnas adicionales.
- En pantalla táctil o con teclado, activa **Mover tarjeta** y elige lista y posición. El diálogo anuncia el rechazo por WIP y, tras un movimiento correcto, devuelve el foco al asa en su nueva ubicación.
- OBSERVADOR consulta sin modificar. MIEMBRO conserva la creación y edición básica de tarjetas, sujeta al mismo WIP en el alta. Los requisitos revisados no asignan expresamente a MIEMBRO la operación de movimiento. Como decisión provisional pendiente de aprobación, solo ADMIN mueve y reordena.

[KAN-32](search-filters-history.md) pausa el movimiento y el reordenamiento mientras haya criterios activos. El WIP sigue usando la ocupación total de cada lista.

## Datos y WIP

`CardsMock.move` valida rol, tarjeta de origen, destino activo del mismo tablero, capacidad y posición de inserción antes de escribir. Aplica el cambio al tablero en una sola actualización. Mantiene los huecos disponibles del origen y conserva las posiciones de registros archivados o retirados. En el destino reutiliza las posiciones visibles y, para una entrada adicional, reserva una posición después de todos sus registros. Las tarjetas se leen en orden de posición. La tarjeta trasladada mantiene su ID, detalles y relaciones, incluidos etiquetas, checklist y comentarios.

El WIP usa el límite opcional de la lista. El conteo incluye tarjetas activas visibles, de acuerdo con la consulta de [examples.sql](../../database/examples.sql). Alcanzar exactamente el límite es válido. Al llegar al límite, las altas y los movimientos entrantes quedan bloqueados. Reordenar dentro de la lista sigue permitido porque el conteo no aumenta. Si se reduce el límite por debajo del conteo, se conservan las tarjetas y se bloquean nuevas incorporaciones hasta recuperar capacidad. El conteo aplicado por el mock y la política ante la reducción quedan pendientes de aprobación.

En la futura API, una transacción deberá verificar el rol, bloquear ambas listas en orden estable, repetir el conteo de destino y ajustar posiciones respetando la restricción diferible del [esquema](../../database/schema.sql). El historial podrá registrar el movimiento en esa misma transacción. KAN-29 opera en memoria.

## Pruebas

- Navegador a 1180 × 740 y 390 × 844. Arrastre con ratón, cancelación al soltar fuera, advertencia al arrastrar a una lista llena, alta bloqueada, movimiento con teclado y diálogo en viewport móvil. En escritorio, con cuatro listas, se comprobó que el ancho adicional queda dentro del área desplazable del tablero. La entrada con un dedo en un dispositivo físico y la cancelación del arrastre con Escape no se comprobaron directamente.
- Servicios. Movimientos consecutivos, lista vacía y sin límite, reordenamiento en ambos sentidos con WIP alcanzado, reducción por debajo de la ocupación, preservación tras un rechazo, archivo y restauración, aislamiento entre tableros, permisos de los tres roles, IDs únicos y conservación de detalles y actividad.
- Compilación Angular y comprobación de espacios con Git.
