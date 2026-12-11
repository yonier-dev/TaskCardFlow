# KAN-44 · BE-09 · Implementar movimiento de tarjetas y límites WIP

## Objetivo y estado

Implementar movimiento de tarjetas y límites WIP en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico: IMPLEMENTADO EN RAMA `andres` (no publicado en main).** EP-24 implementada conforme al contrato REST V2.1. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Índice activo, restricción de posición diferible y arrastre Angular por ancla.

**Evidencia.** Kanban.targetAt en [kanban.ts](../../frontend/src/app/features/kanban/kanban.ts), CardsMock.move y [examples.sql](../../database/examples.sql). [Trazabilidad consolidada](../archive/backend-planning/current-status.md)

## Implementación (rama `andres`)

- Ruta: `PATCH /api/v1/tarjetas/:cardId/mover` (EP-24), acceso ADMIN.
- Controlador: `CardsController.move` con DTO `MoveCardDto` (sourceId, destinationId, beforeId nullable).
- Servicio: `CardsService.move` bajo `BoardTransactions.mutateResource` (transacción única, lock de tablero FOR UPDATE, listas bloqueadas en UUID ascendente, tarjetas bloqueadas FOR UPDATE).
- Repositorio: `CardsRepository.lockCardsInLists`, `setPosition`, `findActiveCard`, `cardsInLists`.
- Reglas: origen y destino activos del mismo tablero; ancla válida en destino (null = final); self-ancla = 200 sin cambios; reorden interno no consume cupo WIP; entrada a lista llena = 409 WIP_FULL; recursos archivados/retirados = 409 ARCHIVED o 404; origen obsoleto = 409 STALE_SOURCE; ancla inválida = 409 STALE_ANCHOR.
- Evento: `CARD_MOVED` o `CARD_REORDERED` en la misma transacción; no hay evento en no-ops ni rechazos.
- Posiciones reasignadas consecutivamente por lista afectada con restricción `uq_tarjetas_lista_posicion` diferida durante la transacción.
- MoveResult devuelve las listas implicadas (origen primero, destino después) con cards y Wip, incluso listas vacías.

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-24. [Contrato normativo V2.1](../api/rest-v2.1.md). |
| Archivos y módulos | `backend/src/cards/cards.controller.ts`, `cards.service.ts`, `cards.repository.ts`, `cards.dto.ts`; helper WIP compartido en `kanban-projection.ts`. |
| DTO, servicios y controladores | sourceId, destinationId, beforeId nullable, MoveResult con listas incluso vacías. |
| PostgreSQL | listas.limite_wip, tarjetas.posicion/id_lista/eliminada_en/archivada e historial. |
| SQL parametrizado y transacciones | Lock por tablero y listas cuando proceda; validar origen/ancla, contar activas, diferir unicidad y reordenar sin tocar posiciones históricas. |
| Permisos y reglas | Solo A mueve. Reorden interno no consume cupo. Alta/ingreso a lista llena bloqueados; salida y reducción permitidas. |
| Errores y casos límite | 409 STALE_SOURCE, STALE_ANCHOR, WIP_FULL, ARCHIVED, POSITION_LIMIT. Destino ajeno 404. |
| Dependencias de entrega | [KAN-42](KAN-42.md), [KAN-43](KAN-43.md) |

## Trabajo restante y procedimiento

Protocolo WIP y movimiento, resultados coherentes para ambas listas.

Extraer regla WIP temprano para KAN-39/42/43; implementar move bajo transacción y compartir presentación Wip.

## Pruebas y aceptación

- **Evidencia disponible.** Índice activo, restricción de posición diferible y arrastre Angular por ancla.
- **Pruebas ejecutadas (rama `andres`).** Unitarios DTO (cards.spec.ts), HTTP de integración PostgreSQL aislado en `backend/test/cards.e2e-spec.ts`: movimiento intra-lista (inicio, medio, final), inter-lista, lista vacía, conservación de orden, no-op (autoancla/mismo orden), 401 no autenticado, 403 MIEMBRO/OBSERVADOR, 404 tarjeta inexistente, 409 STALE_SOURCE, 404 destino inexistente/otro tablero, 409 STALE_ANCHOR, 409 ARCHIVED, 400 DTO inválido, WIP_FULL destino lleno, WIP sin límite, reorden interno con límite alcanzado, carrera último cupo (200+409), rollback ante fallo de evento, consistencia de posiciones únicas, ausencia de eventos en no-ops.
- **Definición de terminado.** Autoancla y mismo orden son 200 sin cambio ni evento; traslado y WIP usan el mismo lock que alta/archivo/edición.

Ejecutar pruebas de escritura únicamente en el entorno aislado. [Estrategia de pruebas](../testing/acceptance.md)

## Responsabilidad de updatedAt

En EP-24 ejecutar UPDATE solo sobre filas con posición o lista realmente cambiadas, para que el trigger marque updatedAt. Aceptación: autoancla y mismo orden no cambian timestamps. [Decisión KAN-37](KAN-37.md)
