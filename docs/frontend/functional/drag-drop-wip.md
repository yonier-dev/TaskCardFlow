# Movimiento de tarjetas y límites WIP

ADMIN puede arrastrar desde el asa de una tarjeta con ratón. Suelte sobre la mitad superior o inferior de otra tarjeta para insertar antes o después, o sobre un espacio libre para añadir al final de la lista. El borde indica el destino y distingue las listas llenas. Escape, perder la captura del puntero o soltar fuera del tablero descartan el arrastre.

El botón **Mover tarjeta** permite seleccionar lista y posición con teclado o mediante pulsación táctil. Al confirmar un movimiento válido, el foco vuelve al asa en su nueva ubicación. La [búsqueda y los filtros](search-filters-history.md) pausan tanto el arrastre como el movimiento por diálogo para conservar la posición inequívoca entre tarjetas ocultas.

En REST, ocupación, límite y disponibilidad los decide la API y se muestran desde EP-11. Si dos cuentas intentan ocupar el último cupo, la petición rechazada recibe WIP_FULL y la UI vuelve a leer el tablero. Tras un retiro se actualiza la capacidad. El movimiento REST queda para un corte posterior. [Evidencia de ST-03](../../integration/kan-33/03-lists-cards-kanban.md)

## Capacidad y orden en Demo

La ocupación es el número de tarjetas activas de la lista, incluidas las que un filtro oculta. Un WIP vacío indica capacidad sin límite. Alcanzar exactamente el límite es válido. Mientras el conteo sea igual o superior al WIP, la lista rechaza altas y movimientos entrantes y muestra **Límite alcanzado**. Se permite reordenar dentro de la misma lista. Reducir el límite por debajo de la ocupación conserva las tarjetas existentes.

[CardsMock.move](../../../frontend/src/app/mocks/cards.mock.ts) comprueba origen, destino activo del mismo tablero, permiso, capacidad y posición antes de escribir. Actualiza el tablero en una sola operación. En el origen puede quedar un hueco. En el destino se reutilizan posiciones visibles y, cuando se incorpora una tarjeta, se reserva un puesto después de las posiciones ocupadas. Las posiciones de registros archivados o retirados se respetan. La tarjeta trasladada conserva datos, ID y relaciones.

El [registro de decisiones](../../integration/pending-decisions.md#decisiones-de-negocio) recoge la política de concurrencia y alcance del WIP. El diseño 16 del [inventario](../design/figma-frames.json) sirve como referencia visual.
