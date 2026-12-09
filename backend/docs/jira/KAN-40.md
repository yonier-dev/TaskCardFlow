# KAN-40 · BE-05 · Implementar miembros, roles y permisos

**Estado técnico: COMPLETADA.** EP-12 a EP-15 se validaron por HTTP con
PostgreSQL local aislado. La gestión exige membresía ADMIN vigente en un
tablero activo. [Contrato REST V2.1](../api-contract.md)

| Operación | Resultado | Regla |
| --- | --- | --- |
| EP-12 GET /tableros/:boardId/miembros | 200 Member[] | Directorio por fecha de ingreso e ID de membresía. |
| EP-13 POST /tableros/:boardId/miembros | 201 Member | Busca una cuenta registrada por correo normalizado después de autorizar. El duplicado devuelve 409 MEMBER_DUPLICATE. |
| EP-14 PATCH /tableros/:boardId/miembros/:userId | 200 Member | Protege al creador y permite la auto-degradación de otro ADMIN. Un rol idéntico para un integrante no creador conserva la fila y el historial. |
| EP-15 DELETE /tableros/:boardId/miembros/:userId | 204 sin cuerpo | Protege al creador y permite el auto-retiro de otro ADMIN. La repetición devuelve 404. |

Las rutas llevan el prefijo /api/v1. En PATCH y DELETE, userId apunta a la
cuenta. Member.id identifica la membresía y es la referencia usada por
asignaciones y filtros.

## Reconciliación futura en Angular

- Cuando el usuario cambie su propio rol, actualizar el inventario y releer
  Kanban para aplicar el rol vigente. Cerrar el diálogo de gestión si pierde
  ADMIN y descartar respuestas tardías del directorio.
- Al confirmar el auto-retiro con 204, invalidar el directorio y la vista
  Kanban, limpiar el contexto del tablero y volver al inventario. Cuando la
  pérdida de acceso sea externa, reconciliar el 404 mediante el inventario.
- Tras retirar a otro integrante, refrescar Kanban para retirar del directorio y
  de los filtros su ID de membresía y actualizar las tarjetas. Limpiar ese ID
  de los borradores, conservar la revisión original y resolver cualquier
  412 STALE_EDIT mediante el flujo de relectura y confirmación de REST V2.1.

[Arquitectura](../technical/architecture.md#gestión-de-miembros) ·
[Trazabilidad de pruebas](../testing/acceptance.md#verificación-de-kan-40)
