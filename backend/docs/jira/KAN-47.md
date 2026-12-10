# KAN-47 · BE-12 · Búsqueda, filtros e historial

**Estado técnico: COMPLETADA.** EP-37 y la compatibilidad de EP-11 con
búsqueda y filtros locales se verificaron en PostgreSQL aislado.
[Contrato REST V2.1](../api-contract.md)

## EP-37 · Historial de tablero

`GET /api/v1/tableros/:boardId/historial` devuelve `200 Activity[]`,
incluido `[]` para un tablero sin actividad. Requiere sesión persistente
vigente y ADMIN de tablero activo. Devuelve 401 ante sesión ausente,
inválida o revocada, 404 si el tablero es ajeno o inexistente, 403 para
MIEMBRO u OBSERVADOR y 409 `ARCHIVED` para ADMIN de tablero archivado.
La ruta rechaza cuerpos y parámetros de consulta.

Cada elemento contiene `id`, `boardId`, `cardId`, `actorId`,
`actorName`, `action`, `detail` y `createdAt`. El orden es fecha e
ID descendentes. `createdAt` se devuelve en UTC con milisegundos.
`cardId` es null para operaciones generales. `actorName` se obtiene de
`historial.actor_nombre` y conserva el null legado. La lectura incluye
eventos de tarjetas retiradas, recursos archivados y antiguos integrantes
del tablero activo. [Arquitectura](../technical/architecture.md#lectura-del-historial)

## Trazabilidad comprobada

| Módulo | Acciones verificadas | Referencia de tarjeta |
| --- | --- | --- |
| Tableros | `BOARD_CREATED`, `BOARD_RENAMED`, `BOARD_ARCHIVED`, `BOARD_RESTORED` | null |
| Membresías | `MEMBER_ADDED`, `MEMBER_ROLE_CHANGED`, `MEMBER_REMOVED` | null |
| Listas | `LIST_CREATED`, `LIST_UPDATED`, `LIST_ARCHIVED`, `LIST_RESTORED` | null |
| Tarjetas | `CARD_CREATED`, `CARD_UPDATED`, `CARD_REMOVED` | ID de tarjeta |
| Selectores | `SELECTORS_UPDATED` | ID de tarjeta |
| Etiquetas | `LABEL_CREATED`, `LABEL_UPDATED`, `LABEL_DELETED` | null |

BoardEvents conserva el actor de sesión, su nombre al escribir, el tablero
y un detalle generado por el servidor. Las pruebas de rollback por errores
de historial cubren los módulos de la tabla. Los rechazos y las operaciones
sin cambios efectivos dejan el historial intacto. Las bajas con cascada
generan un evento para la operación principal.
[Pruebas de aceptación](../testing/acceptance.md#verificación-de-kan-47)

## Búsqueda y filtros locales

EP-11 aporta título y descripción para búsqueda, fecha UTC y prioridad
para filtros, IDs de membresía y etiqueta con sus catálogos, y listas con
posiciones y estado. ADMIN, MIEMBRO y OBSERVADOR reciben los datos activos.
Se excluyen las listas archivadas y las tarjetas archivadas o retiradas.
El directorio Person expone ID de membresía, ID de cuenta y nombre.

Angular calcula el subconjunto visible mediante `filterCards` y usa el
conjunto activo completo para el contador WIP. EP-11 también devuelve la
ocupación completa por lista. La proyección existente satisface este flujo.
[Búsqueda y filtros de Angular](../../../frontend/docs/functional/search-filters-history.md)

## Verificaciones pendientes

Verificar los eventos de movimiento y reordenamiento cuando esté disponible
KAN-44, y los de checklist, ítems y comentarios cuando esté disponible
KAN-46. La integración HTTP de Angular corresponde a KAN-48 e incluye
mostrar un nombre histórico no disponible cuando `actorName` sea null.
La evidencia de privilegios de KAN-47 corresponde al clúster local
desechable. [Seguridad](../technical/security.md#historial-de-solo-anexado)
