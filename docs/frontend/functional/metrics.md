# Métricas del tablero

**Métricas** está disponible para ADMIN en un tablero activo. El diálogo de solo lectura presenta el total y una gráfica con un conteo textual por lista. **Cerrar** o Escape vuelve al tablero. El alcance abarca toda la colección activa, incluso mientras hay una búsqueda sin coincidencias.

| Indicador | Cálculo o disponibilidad |
| --- | --- |
| Tarjetas | Suma del número de tarjetas activas de todas las listas activas del tablero. |
| Tarjetas por lista | Conteo de tarjetas activas por lista, con el nombre actual y una fila de valor cero para las listas vacías. El ancho porcentual de la barra es el conteo de esa lista dividido por el mayor conteo entre las listas, multiplicado por 100. Si el máximo es cero, los anchos son cero. |
| Completadas y En curso | Se muestran como no disponibles. El frontend simulado no consume categorías de listas. PostgreSQL V2.0 admite esa clasificación para la futura integración. Consulte la [decisión de clasificación](../../integration/pending-decisions.md#decisiones-de-negocio). |

Se excluyen las listas archivadas y las tarjetas archivadas o retiradas. Una lista restaurada reincorpora sus tarjetas activas. El total se actualiza con las altas y los retiros, mientras que un traslado entre listas activas cambia la distribución. Una edición de atributos, orden o WIP que conserva la pertenencia activa deja el total intacto. Si no hay listas activas, el diálogo muestra el total cero y un estado vacío.

[BoardMetricsMock](../../../frontend/src/app/mocks/board-metrics.mock.ts) comprueba el rol y consulta los datos de tableros, listas y tarjetas. [calculateBoardMetrics](../../../frontend/src/app/models/board-metrics.ts) deriva los valores sin modificar la colección. El diseño 19 del [inventario](../design/figma-frames.json) define la referencia de escritorio y móvil.
