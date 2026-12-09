# KAN-42 · BE-07 · Implementar módulo de listas

**Estado técnico: COMPLETADA.** EP-16 a EP-19 se validaron con PostgreSQL
18.7 local aislado. [Contrato REST V2.1](../api-contract.md)

| Operación | Éxito | Regla |
| --- | --- | --- |
| EP-16 GET /api/v1/tableros/:boardId/listas/archivadas | 200 List[] | ADMIN y MIEMBRO de tablero activo. Solo listas archivadas, por posición e ID. |
| EP-17 POST /api/v1/tableros/:boardId/listas | 201 List | ADMIN. Posición siguiente al máximo, incluidas archivadas. El desbordamiento devuelve 409 POSITION_LIMIT. |
| EP-18 PATCH /api/v1/listas/:listId | 200 List | ADMIN de tablero y lista activos. Cambia nombre, WIP o ambos. Null elimina el límite y la omisión conserva el campo. |
| EP-19 PATCH /api/v1/listas/:listId/archivo | 200 List | ADMIN de tablero activo. Cambia solo la bandera y devuelve 409 ALREADY_IN_STATE si se repite. |

Los cambios reales escriben historial en la misma transacción. Un PATCH
con valores canónicos idénticos conserva la fila y el historial. Bajar WIP
o restaurar una lista sobreocupada conserva las tarjetas, sus estados y sus
posiciones. Kanban informa available=0 cuando se alcanza o supera el límite.

## Integración futura

Al confirmar el archivo o la restauración, reconciliar las listas de EP-11
y EP-16, conservar sus posiciones y refrescar la vista Kanban para recuperar
tarjetas y WIP al restaurar. Enviar solo campos editados en EP-18. Usar
wipLimit null al quitar el límite y tomar available y full de la respuesta.
Las reglas de admisión de nuevas tarjetas y movimientos se incorporarán en
KAN-43 y KAN-44.

[Infraestructura reutilizable](../technical/architecture.md#listas-y-wip) ·
[Trazabilidad de pruebas](../testing/acceptance.md#verificación-de-kan-42)
