# KAN-45 · BE-10 · Responsables, etiquetas, prioridades y vencimientos

**Estado técnico: COMPLETADA.** EP-25 a EP-28 se verificaron por HTTP
contra PostgreSQL local aislado. [Contrato REST V2.1](../api-contract.md)

| Endpoint | Resultado | Alcance |
| --- | --- | --- |
| EP-25 PUT /api/v1/tarjetas/:cardId/selectores | 200 Card | ADMIN de tarjeta, lista y tablero activos. Reemplaza responsables, etiquetas, vencimiento y prioridad. |
| EP-26 POST /api/v1/tableros/:boardId/etiquetas | 201 Label | ADMIN de tablero activo. Normaliza nombre y color. Permite nombres repetidos. |
| EP-27 PATCH /api/v1/etiquetas/:labelId | 200 Label | ADMIN de tablero activo. Edita nombre, color o ambos sin tocar vínculos. |
| EP-28 DELETE /api/v1/etiquetas/:labelId | 204 vacío | ADMIN de tablero activo. Borra la etiqueta y refresca los timestamps de todas las tarjetas vinculadas. Una segunda llamada devuelve 404. |

EP-25 requiere la revisión obtenida al abrir el borrador. Se envía entre
comillas dobles en `If-Match`. La ausencia devuelve 428
`PRECONDITION_REQUIRED`, el formato inválido devuelve 400 y una revisión
obsoleta devuelve 412 `STALE_EDIT`. Los IDs de responsables son de
membresía. Los responsables y etiquetas deben existir en el tablero.
Los arrays vacíos limpian vínculos y null limpia prioridad o vencimiento.
El vencimiento se guarda como DATE y se devuelve como `dueAt` a
medianoche UTC. Un cambio de texto conserva la revisión de selectores.

Los cambios efectivos registran un evento en la misma transacción. Un PUT
o PATCH con valores canónicamente iguales conserva las filas y el historial.
Al eliminar una etiqueta se actualizan también las tarjetas archivadas y
retiradas que estaban vinculadas. Al proyectar una tarjeta, su revisión se
deriva de los vínculos vigentes.

## Integración Angular

Mantener la revisión original del borrador hasta aplicar. Ante 412,
releer el detalle, conservar la edición local y confirmar antes de
reaplicarla. Tras un cambio de catálogo, reconciliar el catálogo por ID.
Al eliminar una etiqueta, retirar ese ID del borrador y conservar su
revisión original para detectar un cambio concurrente de selectores.

[Arquitectura](../technical/architecture.md#selectores-y-etiquetas) ·
[Pruebas de aceptación](../testing/acceptance.md#verificación-de-kan-45)
