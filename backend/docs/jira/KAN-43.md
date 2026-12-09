# KAN-43 · BE-08 · Implementar módulo de tarjetas

**Estado técnico: COMPLETADA.** EP-20 a EP-23 se verificaron con PostgreSQL
18.7 local aislado. [Contrato REST V2.1](../api-contract.md)

| Operación | Éxito | Regla |
| --- | --- | --- |
| EP-20 GET /api/v1/tarjetas/:cardId | 200 CardDetail | ADMIN, MIEMBRO y OBSERVADOR de tarjeta activa. Incluye checklist y comentarios ordenados. |
| EP-21 POST /api/v1/listas/:listId/tarjetas | 201 Card | ADMIN y MIEMBRO de lista activa. Comprueba WIP y posición bajo bloqueo. Location apunta al detalle. |
| EP-22 PATCH /api/v1/tarjetas/:cardId | 200 Card | ADMIN y MIEMBRO. Parche disperso de título y descripción con revisión de selectores estable. |
| EP-23 DELETE /api/v1/tarjetas/:cardId | 204 vacío | ADMIN. Retiro lógico e idempotencia autorizada mientras el tablero siga activo. |

El alta comienza en cero y usa la siguiente posición efectiva. Las tarjetas
archivadas retienen su posición y las retiradas dejan de ocuparla. La
ocupación WIP cuenta solo tarjetas activas. El retiro conserva la posición
histórica, la fila, las relaciones y la autoría. Si se repite en el mismo
tablero activo, devuelve 204 aunque la lista se haya archivado después.

## Integración futura

Incorporar la respuesta Card al conjunto de la lista tras el alta y
reconciliar la ocupación con Kanban. En cambios de texto, enviar solo
los campos editados y conservar la revisión de un borrador de selectores.
Al confirmar el retiro, quitar la tarjeta de la vista activa, cerrar su
detalle y actualizar WIP. Ante un resultado incierto, releer el detalle o
Kanban para reconciliar el estado del servidor.

[Infraestructura de tarjetas](../technical/architecture.md#tarjetas-y-proyecciones) ·
[Trazabilidad de pruebas](../testing/acceptance.md#verificación-de-kan-43)
