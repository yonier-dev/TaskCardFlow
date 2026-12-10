# Kanban y listas

`/boards/:boardId` presenta el tablero activo, el rol de la sesión y las listas con sus tarjetas. Las columnas siguen el orden del tablero. En móvil se apilan y en escritorio el área de columnas se desplaza horizontalmente cuando hay más listas de las que caben. La navegación ofrece regreso a Mis tableros, perfil y cierre de sesión según el tamaño y la vista.

En REST, EP-11 presenta listas y tarjetas activas, el WIP y el rol confirmado. ADMIN crea, edita, archiva y restaura listas. MIEMBRO puede consultar las archivadas. OBSERVADOR accede al tablero y a los detalles de tarjetas. El inventario archivado carga bajo demanda. [Alcance y evidencia de ST-03](../../integration/kan-33/03-lists-cards-kanban.md)

## Gestión de listas en Demo

ADMIN puede usar **Añadir lista** y seleccionar un título antes de **Editar lista** o **Archivar lista**. El formulario requiere un nombre de hasta 120 caracteres después de recortar espacios. El [límite WIP](drag-drop-wip.md) admite un entero entre 1 y 2 147 483 647 o un campo vacío para indicar que la lista carece de límite. Las opciones de color de lista se muestran deshabilitadas porque el modelo no contiene ese campo.

Una lista nueva queda al final, después de las posiciones ya registradas, incluidas las archivadas. Archivar exige confirmación. Desde **Archivados**, ADMIN puede restaurar la lista y MIEMBRO puede consultarla. El archivo oculta sus tarjetas y la restauración conserva la identidad, la posición y los datos de la lista y de sus tarjetas. Una lista nueva empieza sin tarjetas. Si se archivan todas, la vista muestra el estado vacío del tablero.

## Datos y vistas relacionadas

[ListsMock](../../../frontend/src/app/mocks/lists.mock.ts) mantiene las listas por tablero. En la primera apertura como ADMIN se inicializan «Por hacer», «En progreso» y «Hecho», con tarjetas de demostración. Los nombres y los límites pueden modificarse. La [vista Kanban](../../../frontend/src/app/features/kanban) consume la colección completa y deriva la vista de [búsqueda y filtros](search-filters-history.md), mientras que ocupación y [métricas](metrics.md) conservan el total real.

La [matriz de permisos](members.md) describe el acceso según rol. Los diseños 09 a 11, 13, 14 y 22 del [inventario](../design/figma-frames.json) sirven como referencia visual.
