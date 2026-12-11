# Métricas del tablero

**Métricas** está disponible para ADMIN en un tablero activo.
El diálogo es de solo lectura. Cerrar o Escape devuelve el foco
al tablero. Los informes no dependen de los filtros de búsqueda.

## Indicadores generales

| Indicador | Cálculo o disponibilidad |
| --- | --- |
| Tarjetas activas | Total de tarjetas activas de las listas activas. |
| Listas activas | Número de listas incluidas en el informe. |
| Promedio por lista | Total de tarjetas dividido por listas activas; cero si no hay listas. |
| Distribución por lista | Conteo y porcentaje respecto al total de tarjetas activas. |
| Gráfica circular | Representación de la distribución porcentual mediante CSS nativo. |
| Listas saturadas | Listas cuyo estado WIP indica que alcanzaron su límite. Disponible en REST cuando hay datos WIP. |

Se excluyen las listas y tarjetas archivadas o retiradas.
Las listas activas vacías conservan su fila con valor cero.
Si no hay tarjetas, los porcentajes son cero.

## Capacidad y asignación de trabajo

| Indicador | Cálculo |
| --- | --- |
| Capacidad WIP | Ocupación, límite y disponibilidad confirmados por EP-11. |
| Tarjetas asignadas | Tarjetas activas con al menos un responsable. |
| Sin responsable | Tarjetas activas sin responsables. |
| Porcentaje de asignación | Tarjetas asignadas divididas por tarjetas activas. |
| Carga por responsable | Número de tarjetas activas asociadas a cada persona mediante su userId. |
| Prioridades | Conteo y porcentaje de tarjetas Alta, Media, Baja y sin prioridad. |

Una tarjeta con varios responsables se contabiliza para cada
persona, pero solo una vez en el total de tarjetas asignadas.

## Fuentes de datos

En REST se consulta EP-38 al abrir el diálogo. El total y los
conteos por lista proceden del servidor. Los porcentajes visuales
se calculan respecto al total, sin depender de la normalización
de barras del modelo anterior.

Las métricas adicionales utilizan el último contexto Kanban
disponible de EP-11. No realizan consultas individuales por tarjeta.
Este contexto y EP-38 no constituyen necesariamente una única
lectura atómica del tablero.

En Demo, [BoardMetricsMock](../../../frontend/src/app/mocks/board-metrics.mock.ts)
y [calculateBoardMetrics](../../../frontend/src/app/models/board-metrics.ts)
conservan las fuentes en memoria y los indicadores básicos.

## Implementación

- [Componente](../../../frontend/src/app/features/kanban/board-metrics.ts)
- [Plantilla](../../../frontend/src/app/features/kanban/board-metrics.html)
- [Estilos](../../../frontend/src/app/features/kanban/board-metrics.css)

El panel incorpora diseño adaptable, gráfica circular y barras
sin dependencias externas. El diseño 19 del
[inventario Figma](../design/figma-frames.json) constituye la
referencia visual original, anterior al rediseño.

## Limitaciones

- Completadas y En curso se retiraron de la presentación.
  EP-38 conserva ambos campos como null; no cambia el contrato REST.
- Las métricas de capacidad, asignación y prioridades ampliadas
  están disponibles únicamente en REST.
- No se implementa progreso global de checklist porque sus datos
  completos pertenecen al detalle individual de cada tarjeta.
- No se incorporan todavía métricas de vencimientos ni etiquetas.
- La aceptación integral de accesibilidad, teclado y navegadores
  permanece dentro del alcance de ST09, KAN-34 y KAN-35.

Consulte las [decisiones de negocio](../../integration/pending-decisions.md#decisiones-de-negocio)
y la [evidencia de ST08](../../integration/kan-33/08-history-metrics.md).
