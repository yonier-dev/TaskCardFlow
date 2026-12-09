# KAN-46 · BE-11 · Implementar checklist y comentarios

## Objetivo y estado

Implementar checklist y comentarios en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico recomendado: PENDIENTE.** Requiere trabajo adicional para cerrar. El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** DDL de checklist único, ítems, comentario y mocks de colaboración.

**Evidencia.** [card-activity.mock.ts](../../../frontend/src/app/mocks/card-activity.mock.ts) y [schema.sql](../../../database/schema.sql). [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-29 a EP-36. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | src/checklists/ y src/comments/ con controller/service/repositorio. Compartir lectura con CardDetail. |
| DTO, servicios y controladores | Checklist, Item, Comment; name, description, completed y content según ficha. |
| PostgreSQL | checklists, items_checklist, comentarios, usuarios, tarjetas, historial. |
| SQL parametrizado y transacciones | Insert checklist bajo lock y unique; ítem max+1; delete en cascada, preservar tarjeta/comentarios. Autor tomado de sesión. |
| Permisos y reglas | A estructura, A/M marcan y comentan, O lectura por EP-20. No editar/borrar comentarios reservados. |
| Errores y casos límite | 409 CHECKLIST_EXISTS/POSITION_LIMIT/ARCHIVED, 400 booleano/texto inválido, 404 hijo ajeno. |
| Dependencias de entrega | [KAN-39](../jira/KAN-39.md), [KAN-43](../jira/KAN-43.md) |

## Trabajo restante y procedimiento

Operaciones de estructura, estado y comentario, mapeo de lectura de detalle.

Entregar proyección de detalle temprano para 43. Implementar escrituras y emitir eventos enum del contrato.

## Pruebas y aceptación

- **Evidencia disponible.** DDL de checklist único, ítems, comentario y mocks de colaboración.
- **Pruebas obligatorias antes del cierre.** Concurrencia checklist único, orden, no-op, cascada, A/M/O, autor sigue visible tras baja.
- **Definición de terminado.** Roles por campo, orden de ítems/autoría y eventos por cambio.
- **Criterios pendientes.** Operaciones de estructura, estado y comentario, mapeo de lectura de detalle.

Ejecutar pruebas de escritura únicamente en el entorno aislado. Adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)
