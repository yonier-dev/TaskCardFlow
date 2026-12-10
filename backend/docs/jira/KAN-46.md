# KAN-46 · BE-11 · Implementar checklist y comentarios

## Objetivo y estado

Implementar checklist y comentarios en la épica KAN-8 con el alcance de la tarjeta suministrada. **Estado técnico: VALIDADO en la rama local de integración; pendiente revisión y publicación.** El estado oficial de Jira queda fuera de la verificación.

**Trabajo comprobado o antecedente.** DDL de checklist único, ítems, comentario y mocks de colaboración.

**Evidencia.** [card-activity.mock.ts](../../../frontend/src/app/mocks/card-activity.mock.ts) y [schema.sql](../../../database/schema.sql). [Trazabilidad consolidada](../planning/current-status.md)

## Alcance técnico

| Elemento | Detalle |
| --- | --- |
| Endpoints | EP-29 a EP-36 implementados. [Contrato normativo V2.1](../api-contract.md). |
| Archivos y módulos | `src/checklists/` y `src/comments/` con controller/service/repository/dto/module (patrón de `cards/lists/members`). Registrados en `app.module.ts`. Se reutilizó `common/card-detail-projection.ts` y utilidades comunes. |
| DTO, servicios y controladores | Checklist, Item, Comment; `name` (Nombre120), `description` (TextoRequerido), `completed` (booleano estricto) y `content` (TextoRequerido) según ficha/contrato. Se rechazan campos extra. |
| PostgreSQL | checklists, items_checklist, comentarios, usuarios, tarjetas, historial (sin cambios de esquema/migraciones). |
| SQL parametrizado y transacciones | SQL parametrizado. Insert checklist bajo lock y UNIQUE (`CHECKLIST_EXISTS` en carrera); ítem con posición final `max+1` bajo lock (`POSITION_LIMIT`); delete checklist en cascada por FK, preservando tarjeta/comentarios. Autor tomado de sesión. |
| Permisos y reglas | A estructura (EP-29/30/31/32/33/35), A/M marcan y comentan (EP-34/36), O sin escritura. 409 `ARCHIVED` en tarjeta/lista/tablero archivados (tarjeta retirada: 404, alineado a `cards`); no-op sin evento en EP-30/33/34. |
| Errores y casos límite | 409 CHECKLIST_EXISTS/POSITION_LIMIT/ARCHIVED, 400 booleano/texto inválido o campos extra, 404 hijo ajeno o repetido tras borrado. |
| Dependencias de entrega | [KAN-39](../jira/KAN-39.md), [KAN-43](../jira/KAN-43.md) |

## Trabajo realizado

- EP-29 a EP-35 (checklists/ítems) y EP-36 (comentario) implementados con transacción + evento en la misma operación confirmada.
- Eventos: `CHECKLIST_CREATED/RENAMED/DELETED`, `ITEM_CREATED/UPDATED/COMPLETED/REOPENED/DELETED`, `COMMENT_CREATED` (detalle sin texto sensible del comentario).
- No se modificó frontend, contrato REST, esquema SQL ni migraciones.

## Evidencia histórica de la implementación original

- **Evidencia disponible.** DDL de checklist único, ítems, comentario y mocks de colaboración.
- **Pruebas ejecutadas (reales).** `npm run build` (OK), `npm test` (OK, 9 archivos / 22 tests, incluye DTO de checklists y comments), `npm run lint` (OK sin errores; 1 warning preexistente no tocado en `src/database/database.service.ts`).
- **Pruebas e2e escritas pero NO ejecutadas** (requieren PostgreSQL local aislado / `bash backend/test/run-auth-local.sh`; no disponible en este equipo). Archivos: `backend/test/checklists-comments.e2e-spec.ts`, `backend/test/checklists-items-comments.e2e-spec.ts`. Cobertura prevista: éxito EP-29..36, roles A/M/O, sin auth, 400, 404 recurso ajeno, 409 ARCHIVED (tarjeta/lista/tablero), no-op sin evento, carrera checklist único (201/409), cascada al borrar checklist, orden de ítems, autor de comentario desde sesión y reflejo en EP-20 (nombre actual tras baja, sin correo).
- **Definición de terminado.** Roles por campo, orden de ítems/autoría y eventos por cambio.
- **Pendiente antes del cierre.** Ejecutar e2e aislados y adjuntar evidencias por caso de aceptación, con resultados y comandos reproducibles. [Estrategia de pruebas](../testing/acceptance.md)

## Integración controlada

La rama local incorpora la implementación original de Samuel y el main actualizado. EP-29 a EP-36 están disponibles en esta candidatura. Las escrituras JSON de colaboración usan el mismo control de medios, UTF-8 y tamaño que las demás rutas. Los eventos de KAN-46 se leen por EP-37 con ámbito ADMIN. [Informe, matriz de rutas y validación](../integration/kan-46-controlled-integration.md)
