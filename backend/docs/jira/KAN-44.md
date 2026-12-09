# KAN-44 · BE-09 · Implementar movimiento de tarjetas y límites WIP

## Objetivo y estado

Implementar movimiento de tarjetas y límites WIP en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: PENDIENTE.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Índice activo, restricción de posición diferible y arrastre Angular por ancla.

**Evidencia.** Kanban.targetAt en [kanban.ts](../../../frontend/src/app/features/kanban/kanban.ts), CardsMock.move y [examples.sql](../../../database/examples.sql). [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-24. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | src/cards/ movimiento y helper WIP compartido con repositorios; un único responsable de archivos de tarjetas. |
| DTO, servicios y controladores | sourceId, destinationId, beforeId nullable, MoveResult con listas incluso vacías. |
| PostgreSQL | listas.limite_wip, tarjetas.posicion/id_lista/eliminada_en/archivada e historial. |
| SQL parametrizado y transacciones | Lock por tablero y listas cuando proceda; validar origen/ancla, contar activas, diferir unicidad y reordenar sin tocar posiciones históricas. |
| Permisos y reglas | Solo A mueve. Reorden interno no consume cupo. Alta/ingreso a lista llena bloqueados; salida y reducción permitidas. |
| Errores y casos límite | 409 STALE_SOURCE, STALE_ANCHOR, WIP_FULL, ARCHIVED, POSITION_LIMIT. Destino ajeno 404. |
| Dependencias de entrega | [KAN-42](../jira/KAN-42.md), [KAN-43](../jira/KAN-43.md) |

## Trabajo restante y procedimiento

Protocolo WIP y movimiento, resultados coherentes para ambas listas.

Extraer regla WIP temprano para KAN-39/42/43; implementar move bajo transacción y compartir presentación Wip.

## Pruebas y aceptación

- **Evidencia disponible.** Índice activo, restricción de posición diferible y arrastre Angular por ancla.
- **Pruebas obligatorias antes del cierre.** Autodrop, misma posición, carrera último cupo, listas archivadas, origen vacío y stock sobreocupado.
- **Definición de terminado.** Autoancla y mismo orden son 200 sin cambio; traslado y WIP usan el mismo lock que alta/archivo/edición.
- **Criterios pendientes.** Protocolo WIP y movimiento, resultados coherentes para ambas listas.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)

## Responsabilidad de updatedAt

En EP-24 ejecutar UPDATE solo sobre filas con posición o lista realmente cambiadas, para que el trigger marque updatedAt. Aceptación: autoancla y mismo orden no cambian timestamps. [Decisión KAN-37](KAN-37.md)
