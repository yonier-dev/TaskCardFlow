# KAN-47 · BE-12 · Implementar búsqueda, filtros e historial

## Objetivo y estado

Implementar búsqueda, filtros e historial en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: PENDIENTE.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** Búsqueda/filtros ya existen en Angular y el historial SQL base existe.

**Evidencia.** [card-search.ts](../../../frontend/src/app/features/kanban/card-search.ts) y [history.mock.ts](../../../frontend/src/app/mocks/history.mock.ts). [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-37. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | src/history/ con escritor transaccional, reader, service y controller. Adaptar carga de Kanban en KAN-48. |
| DTO, servicios y controladores | Activity con actorName nullable legado, cardId nullable, orden fecha/id; sin ruta de búsqueda ni escritura pública. |
| PostgreSQL | historial.actor_nombre, id_usuario, id_tablero, id_tarjeta, accion, detalle, fecha_hora. |
| SQL parametrizado y transacciones | Insert con PoolClient de mutación y actor de sesión. WHERE id_tablero=$1, DESC fecha/id. Garantizar append-only por grants. |
| Permisos y reglas | A lee tablero activo. Conservar retiradas y no enviar correo/credenciales; no evento por no-op. |
| Errores y casos límite | 409 ARCHIVED, 404 ajeno, 403 M/O. Caída del evento revierte mutación. |
| Dependencias de entrega | [KAN-37](../jira/KAN-37.md), [KAN-39](../jira/KAN-39.md) |

## Trabajo restante y procedimiento

Escritor común de eventos F64 y lectura de historial, integración de filtro local con EP-11.

Entregar primero el escritor como componente compartido con 39; completar EP-37 tras M02 y conectar la búsqueda existente, sin recrear el motor local.

## Pruebas y aceptación

- **Evidencia disponible.** Búsqueda/filtros ya existen en Angular y el historial SQL base existe.
- **Pruebas obligatorias antes del cierre.** Actor histórico vs nombre actual, legado null, rollback del evento, orden y filtro que no altera WIP.
- **Definición de terminado.** Historial persistente e inmutable con snapshot; búsqueda local conserva semántica.
- **Criterios pendientes.** Escritor común de eventos F64 y lectura de historial, integración de filtro local con EP-11.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)
