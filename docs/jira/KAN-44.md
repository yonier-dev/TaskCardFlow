# KAN-44 · BE-09 · Movimiento de tarjetas y límites WIP

EP-24 llegó a `main` en el [PR #26](https://github.com/yonier-dev/TaskCardFlow/pull/26) (`deddbb2`, implementación original de Andrés Quiceno en `af7162b`). La corrección `191a150` se integró en `main` mediante el [PR #28](https://github.com/yonier-dev/TaskCardFlow/pull/28) (`e27f4cc`). [ST05](../integration/kan-33/05-card-movement.md) conecta EP-24 en Angular localmente.

## Contrato y garantías

- `PATCH /api/v1/tarjetas/:cardId/mover` requiere ADMIN, tres campos `sourceId`, `destinationId` y `beforeId` (UUID o null) y ausencia de parámetros query. El interceptor global ya rechazaba estos parámetros en la base.
- La transacción resuelve y bloquea el tablero y las listas antes de reordenar. Una tarjeta retirada se trata como ausente; una archivada no puede moverse. Solo una tarjeta activa del destino puede ser ancla.
- El WIP cuenta las tarjetas activas. Las archivadas siguen ocupando posición y participan en la compactación. Las retiradas conservan su posición histórica.
- La autoancla y el orden visible idéntico conservan filas, marcas e historial. Un cambio efectivo actualiza solo las filas cuya posición o lista cambia, difiere la unicidad y registra el evento en la misma transacción.
- `MoveResult` devuelve primero el origen y luego el destino, incluso si alguno queda vacío. En un reorden devuelve una sola lista. Las tarjetas activas y el WIP coinciden con EP-11.

## Evidencia

Consulta la [matriz de aceptación](../testing/acceptance.md#verificación-de-kan-44) y las [pruebas HTTP](../../backend/test/cards.e2e-spec.ts). El runner con PostgreSQL local temporal verificó las carreras movimiento/movimiento y alta/movimiento, la persistencia final y el rollback. La prueba con posiciones almacenadas en el máximo entero verifica que EP-24 compacta desde cero. El código comprueba el límite antes de escribir. El fixture no reproduce el agotamiento real de la secuencia ni verifica por HTTP ese rechazo `POSITION_LIMIT`.

## Riesgo residual

Las escrituras de la API se serializan por tablero y retienen el lock compartido de sesión durante la transacción. Un escritor externo que omita ese protocolo podría retener el lock directo de una tarjeta después de la última comprobación de vigencia. En esa ventana, el JWT podría expirar antes de que EP-24 adquiera el lock de la tarjeta. El escenario es hipotético y queda fuera de las carreras HTTP verificadas.

[Contrato REST V2.1](../api/rest-v2.1.md) · [Modelo PostgreSQL](../integration/postgresql-model.md)
