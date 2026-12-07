# Métricas del tablero

| Indicador del prototipo 19 | Implementación |
| --- | --- |
| Tarjetas | Suma de conteos de todas las listas activas del tablero. |
| Tarjetas por lista | Conteo de tarjetas activas de cada lista, con nombres actuales y filas de valor cero. El ancho de la barra es el conteo dividido por el mayor conteo del tablero, multiplicado por 100. Si todas las listas están vacías, cada ancho es cero. La longitud indica magnitud relativa al máximo, y el texto expresa el conteo real. |
| Completadas y En curso | Se muestran como no disponibles. El esquema solo define el estado completado para ítems de checklist. El nombre y posición de las listas se pueden cambiar. El equipo debe definir estados de tarjeta y su significado antes de calcular estos indicadores. |

El servicio obtiene datos del tablero autorizado mediante BoardsMock, ListsMock y CardsMock. Excluye listas archivadas y tarjetas archivadas o retiradas. Restaurar una lista reincorpora sus tarjetas activas. Los filtros de Kanban quedan fuera del cálculo. Cambiar título, prioridad, vencimiento, responsables, orden o WIP conserva el conteo mientras no cambie la pertenencia activa de la tarjeta.

ADMIN es el único rol autorizado provisionalmente, según la vista del prototipo. La misma comprobación se aplica en la consulta simulada. El cálculo puro recibe listas y tarjetas y puede reutilizarse sobre datos de una futura API. La API deberá autorizar la consulta y conservar la semántica de alcance y archivo.

## Figma y pruebas

- Prototipo 19 [escritorio 9:3872](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3872) y [móvil 9:3962](https://www.figma.com/design/2fxJ8UIYqGEMB26MMC2p36/TaskCardFlow?node-id=9-3962). Las nuevas capturas quedaron bloqueadas por el límite Starter. Los metadatos previos verifican títulos, tres contadores, barras horizontales y paneles de 450 y 324 px. Colores y espaciados se adaptaron al sistema existente sin comparación de píxeles. El botón Cerrar y la nota de estados amplían la altura del prototipo.
- Navegador a 320 × 568, 390 × 844, 768 × 1024, 1180 × 740 y 1920 × 1080. Se comprobó geometría sin desbordamiento, Escape con restauración de foco y actualización de 4 a 5 tarjetas después del alta, incluso con búsqueda sin coincidencias.
- Prueba M01 en `node tests/audit/run.mjs --coverage`. Comprueba conteos, proporcionalidad, archivo, aislamiento, permisos, mutaciones y ausencia de cambios en las tarjetas al consultar.

La suite pasó de 16 a 17 pruebas aprobadas. V8 informó 94,31 % de líneas, 83,77 % de ramas y 95,58 % de funciones en los módulos cargados. El navegador también mostró 0 tarjetas y el estado vacío al archivar todas las listas.
