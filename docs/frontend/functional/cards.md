# Tarjetas y colaboración

Una tarjeta conserva un identificador estable, la lista a la que pertenece y una posición. **Añadir tarjeta** crea al final de una lista activa si hay capacidad. El título es obligatorio tras recortar espacios y admite hasta 200 caracteres. La descripción es opcional. ADMIN y MIEMBRO pueden crear y editar título y descripción. OBSERVADOR abre detalles en solo lectura. El formulario conserva el borrador hasta **Guardar** y lo descarta con **Cancelar** o Escape.

## Modo REST

ADMIN y MIEMBRO crean tarjetas y editan título y descripción. ADMIN confirma el retiro lógico y los tres roles consultan el detalle de EP-20. Los selectores, el checklist y los comentarios se presentan en lectura. El movimiento REST queda pendiente. [Alcance de ST-03](../../integration/kan-33/03-lists-cards-kanban.md)

## Retiro y movimiento en Demo

ADMIN puede confirmar **Eliminar tarjeta**. La simulación la marca como retirada, conserva su ID y posición y la excluye de la consulta, ocupación y métricas. El historial conserva las actividades ya registradas. Archivar una lista oculta de forma reversible sus tarjetas y relaciones. [Movimiento y WIP](drag-drop-wip.md) describe cómo se trasladan y reordenan.

## Selectores

Solo ADMIN puede aplicar cambios de responsables, etiquetas, prioridad y vencimiento. **Aplicar** guarda los selectores sin confirmar las ediciones de título y descripción. **Cancelar** vuelve a la tarjeta y descarta los cambios del selector.

| Atributo | Regla |
| --- | --- |
| Responsables | Admite varias membresías del mismo tablero. El selector y el servicio evitan repetidos y ajenos. Retirar una membresía limpia sus asignaciones. |
| Prioridad | Baja, Media o Alta. Las tarjetas nuevas empiezan sin prioridad. El valor existe actualmente en el modelo del frontend. |
| Vencimiento | Día de calendario opcional. Se valida la fecha y el mock la guarda a medianoche UTC. La presentación conserva el día seleccionado. **Quitar fecha** limpia el valor. |
| Etiquetas | Admite varias etiquetas del tablero sin duplicados. El catálogo permite a ADMIN crear, editar o eliminar etiquetas, con nombre de hasta 80 caracteres y color hexadecimal de seis dígitos. La eliminación quita las asociaciones de todas las tarjetas del tablero. Los cambios del catálogo se confirman por separado. |

## Checklist y comentarios

Una tarjeta admite un checklist. ADMIN puede crearlo, renombrarlo y eliminarlo, así como añadir, editar y eliminar ítems. El nombre admite hasta 120 caracteres y los ítems deben contener texto. Los ítems aparecen en el orden de alta. La barra de progreso indica el número completado respecto del total. Al confirmar la eliminación del checklist se eliminan también sus ítems.

ADMIN y MIEMBRO pueden marcar o desmarcar ítems y publicar comentarios. Un comentario requiere contenido y conserva el ID de la cuenta autora y su fecha. Los comentarios figuran como mensajes con autor y fecha en hora local. En la interfaz actual, los comentarios se publican y consultan. Todos los roles de un tablero activo pueden consultar la actividad de sus tarjetas.

[CardDialog](../../../frontend/src/app/features/kanban/cards) y sus componentes de etiquetas y actividad consumen [CardsMock](../../../frontend/src/app/mocks/cards.mock.ts), [LabelsMock](../../../frontend/src/app/mocks/labels.mock.ts) y [CardActivityMock](../../../frontend/src/app/mocks/card-activity.mock.ts). Los modelos están en [card.ts](../../../frontend/src/app/models/card.ts) y [card-collaboration.ts](../../../frontend/src/app/models/card-collaboration.ts). Consulte la [matriz de permisos](members.md) y las referencias 09, 12, 15 y 22 en el [inventario de diseño](../design/figma-frames.json).
