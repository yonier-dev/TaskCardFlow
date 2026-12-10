# KAN-39 · BE-04 · Implementar módulo de tableros

**Estado técnico: COMPLETADA.** Los cinco endpoints de tableros se validaron
contra PostgreSQL 18.7 local con TLS. El estado oficial se gestiona por separado.
[Contrato REST V2.1](../api/rest-v2.1.md) · [Estado técnico](../archive/backend-planning/current-status.md)

| Endpoint | Éxito | Regla |
| --- | --- | --- |
| EP-07 GET /api/v1/tableros | 200 BoardSummary[] | Pertenencias vigentes, incluidos archivados, por fecha e ID ascendentes. |
| EP-08 POST /api/v1/tableros | 201 BoardSummary | Alta vacía, membresía ADMIN y evento en una transacción. |
| EP-09 PATCH /api/v1/tableros/:boardId | 200 BoardSummary | ADMIN de tablero activo. Un nombre canónico idéntico conserva la fila y el historial. |
| EP-10 PATCH /api/v1/tableros/:boardId/archivo | 200 BoardSummary | ADMIN. Solo cambia la bandera del tablero. El estado repetido devuelve 409 ALREADY_IN_STATE. |
| EP-11 GET /api/v1/tableros/:boardId/kanban | 200 Kanban | ADMIN, MIEMBRO u OBSERVADOR de tablero activo. |

Para renombrado y Kanban, un integrante autorizado recibe 409 ARCHIVED si
el tablero está archivado. Un usuario ajeno recibe 404, como para un
tablero inexistente. En mutaciones, un integrante sin rol suficiente recibe
403 antes de comprobar el estado de archivo.

## Implementación y pruebas

El [módulo de tableros](../../backend/src/boards/boards.module.ts) reutiliza el guard
de KAN-38 y los servicios de [infraestructura común](../architecture/backend.md#infraestructura-de-tableros).

La [suite HTTP](../../backend/test/boards.e2e-spec.ts) comprueba permisos, inventario,
alta atómica, rollback por membresía, FK diferida e historial, ausencia de
UPDATE en renombrado idéntico, conservación de descendientes, filtros de
actividad, selectores y ocupación WIP. También comprueba archivo concurrente,
pérdida de alcance mientras se espera el bloqueo, logout concurrente y una
escritura intercalada en una lectura Kanban.

Desde la raíz del repositorio, ejecutar la integración aislada con las
herramientas locales de PostgreSQL, Node.js y OpenSSL ya disponibles.

~~~sh
bash backend/test/run-auth-local.sh
~~~

El ejecutor existente instala el esquema en un clúster temporal de loopback y
ejecuta también la regresión de autenticación. Para comprobaciones de código,
ejecutar desde backend npm run build, npm test y npm run lint.
[Trazabilidad de pruebas](../testing/acceptance.md#verificación-de-kan-39)
