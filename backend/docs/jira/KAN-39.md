# KAN-39 · BE-04 · Implementar módulo de tableros

## Objetivo y estado

Implementar módulo de tableros en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: PENDIENTE.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Modelo, FK de creador, mocks y DTO de tablero y vista agrupada.

**Evidencia.** [boards.mock.ts](../../../frontend/src/app/mocks/boards.mock.ts) y [schema.sql](../../../database/schema.sql). [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-07 a EP-11. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | src/boards/ con controller/service/repositorio y proveedor común de autorización/transacción de tablero bajo src/common/. |
| DTO, servicios y controladores | BoardSummary, Kanban, Person, List, Card, Label, Wip. Coordinar proyecciones reutilizables con 40/42/43/44/45 y escritor de eventos con 47. |
| PostgreSQL | tableros, miembros_tablero, usuarios, listas, tarjetas, etiquetas, asignaciones, tarjetas_etiquetas, historial. |
| SQL parametrizado y transacciones | Alta con FK de creador diferida. Snapshot READ ONLY REPEATABLE READ y orden sección 4; agregados por ámbito, evitar N+1 y filas multiplicadas. |
| Permisos y reglas | Sesión para inventario/alta. A para rename/archivo. A/M/O para Kanban activo; correos fuera de Person. |
| Errores y casos límite | 404 ajeno, 403 sin rol, 409 ARCHIVED/ALREADY_IN_STATE. Lista vacía y WIP cero se incluyen. |
| Dependencias de entrega | [KAN-37](../jira/KAN-37.md), [KAN-38](../jira/KAN-38.md) |

## Trabajo restante y procedimiento

CRUD acotado, snapshot Kanban, política de archivo y transacción de dominio.

Publicar primero proveedor común y proyección aislada. Implementar EP-07–10, incorporar EP-11 con lectura de SQL existente, validar mapeos acordados sin depender de mutaciones de otros módulos.

## Pruebas y aceptación

- **Evidencia disponible.** Modelo, FK de creador, mocks y DTO de tablero y vista agrupada.
- **Pruebas obligatorias antes del cierre.** Rollbacks de FK y evento; pérdida de acceso, no-op, inventario archivado y orden de snapshot.
- **Definición de terminado.** Alta cambia tablero y membresía y genera evento; README guía el ensamblaje de Kanban.
- **Criterios pendientes.** CRUD acotado, snapshot Kanban, política de archivo y transacción de dominio.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)
