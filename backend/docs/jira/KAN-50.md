# KAN-50 · BE-15 · Implementar métricas del tablero

## Objetivo y estado

Implementar métricas del tablero en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: PENDIENTE.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** BoardMetrics Angular calcula total activo y distribución con datos locales; esquema tiene categoría nullable.

**Evidencia.** [board-metrics.ts](../../../frontend/src/app/models/board-metrics.ts) y [board-metrics.mock.ts](../../../frontend/src/app/mocks/board-metrics.mock.ts). [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-38. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | src/metrics/ con controller/service/repositorio y proveedor de acceso a tablero. |
| DTO, servicios y controladores | Metrics, rows id/name/count/relative; completed e inProgress null. |
| PostgreSQL | listas, tarjetas y tableros; posición y estados activos. |
| SQL parametrizado y transacciones | LEFT JOIN de tarjetas activas filtradas en predicado del join, WHERE tablero=$1; ordenar y calcular proporción al máximo con divisor cero protegido. |
| Permisos y reglas | Solo A. No inferir categoría ni añadir métricas de responsable reservadas. |
| Errores y casos límite | 403/404/409 ARCHIVED; tablero sin listas, listas vacías, retiros y conteos cero. |
| Dependencias de entrega | [KAN-39](../jira/KAN-39.md), [KAN-42](../jira/KAN-42.md), [KAN-43](../jira/KAN-43.md) |

## Trabajo restante y procedimiento

Lectura de métricas de tablero activo para A, con listas vacías y sin sesgo de filtros.

Implementar lectura única o snapshot coherente y adaptar proyección visual sin cambiar filtros ni UI inaplicable.

## Pruebas y aceptación

- **Evidencia disponible.** BoardMetrics Angular calcula total activo y distribución con datos locales; esquema tiene categoría nullable.
- **Pruebas obligatorias antes del cierre.** Lista sin tarjetas, archivo/retiro, relativo, filtro UI independiente y negativa M/O.
- **Definición de terminado.** EP-38 conserva indicadores actuales y null en completadas/en curso.
- **Criterios pendientes.** Lectura de métricas de tablero activo para A, con listas vacías y sin sesgo de filtros.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)
