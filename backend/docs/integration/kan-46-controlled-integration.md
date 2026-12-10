# KAN-46 · Integración controlada de checklist, ítems y comentarios

**Dictamen: APTO PARA INTEGRACIÓN CON OBSERVACIONES.** La candidatura local conserva la implementación de Samuel, pasa la regresión del backend actualizado y corrige el incumplimiento HTTP que bloqueaba la auditoría. Quedan pendientes la revisión manual de la fusión y la validación de escritura desde Angular.

## Referencias y alcance

Tras `git fetch origin`, `origin/samuel` se mantuvo en `493fef3def9dea4f00fade5ea8f49745f308dece`, sin diferencias con el commit auditado. `origin/main` resolvió `050bfa5178e1bfba53165ab858c5100ea98b43c0`, que incorpora KAN-45/47/50 y los avances de KAN-48 y KAN-33. Se consultaron REST V2.1, la [ficha KAN-46](../jira/KAN-46.md), la [remediación KAN-48](kan-48/06-http-remediation.md) y los siete informes originales de auditoría en `/home/yonier_vega/auditorias/TaskCardFlow/KAN-46/`.

Rama `integracion/samuel-kan46`, worktree WSL en `/mnt/c/Users/Yonier Vega/.codex/worktrees/samuel-kan46/TaskCardFlow`. Se inició la fusión local con `git -c core.filemode=false merge --no-commit --no-ff 050bfa5178e1bfba53165ab858c5100ea98b43c0`. El único conflicto, en AppModule, se resolvió registrando ChecklistsModule y CommentsModule junto con LabelsModule y MetricsModule. Las rutas de historial se conservan en BoardsModule. HEAD y MERGE_HEAD preservan ambas líneas de historial para la revisión. El worktree montado presenta permisos sintéticos; usar `git -c core.filemode=false` para inspeccionar contenido sin ruido de esos permisos.

## Matriz contractual verificada

A = ADMIN, M = MIEMBRO. Todas las rutas están bajo `/api/v1`, con sesión y UUID validados. Los DELETE exigen ausencia de cuerpo. En las ocho operaciones, la prueba verifica 401 con credencial ausente o inválida aunque haya query, 400 VALIDATION_ERROR con sesión válida y query, y el éxito sin query. Los rechazos se comparan con instantáneas completas de checklists, ítems, comentarios, tarjetas (incluidos timestamps) e historial.

| EP | Método y ruta relativa | Actor | Éxito | Evento en EP-37 |
| --- | --- | --- | --- | --- |
| 29 | POST /tarjetas/:cardId/checklist | A | 201 Checklist | CHECKLIST_CREATED |
| 30 | PATCH /checklists/:checklistId | A | 200 Checklist | CHECKLIST_RENAMED |
| 31 | DELETE /checklists/:checklistId | A | 204 vacío | CHECKLIST_DELETED |
| 32 | POST /checklists/:checklistId/items | A | 201 Item | ITEM_CREATED |
| 33 | PATCH /items/:itemId | A | 200 Item | ITEM_UPDATED |
| 34 | PATCH /items/:itemId/estado | A/M | 200 Item | ITEM_COMPLETED / ITEM_REOPENED |
| 35 | DELETE /items/:itemId | A | 204 vacío | ITEM_DELETED |
| 36 | POST /tarjetas/:cardId/comentarios | A/M | 201 Comment | COMMENT_CREATED |

En las seis escrituras JSON se probó aceptación al límite exacto de 256 KiB con UTF-8 válido, 415 para text/plain, UTF-16LE, ISO-8859-1 y gzip, 400 para JSON malformado y bytes UTF-8 inválidos, y 413 para un byte por encima del límite. Todos los rechazos devuelven ApiError sin efectos. La infraestructura utiliza el interceptor común de query, el filtro de errores y la detección centralizada `isJsonWrite`. Se preservan las rutas de KAN-45.

Los eventos se consultaron por EP-37 como ADMIN, con membresía MIEMBRO rechazada para esa consulta. Se verificaron acción, UUID de actor/tablero/tarjeta y snapshot de nombre, sin copiar texto de comentario en el detalle ni exponer correo. Las suites de Samuel conservan checklist único, cascada, no-op, orden, roles, ausencia de acceso a recursos ajenos, restricciones de archivado y EP-20. Las regresiones nuevas cubren además altas concurrentes, renombre frente a borrado, expiración/revocación, degradación del actor mientras espera el lock y rollback de ítem y comentario cuando falla el escritor de eventos.

## Seguimiento de la auditoría original

| Hallazgo | Severidad | Causa, corrección y archivo | Prueba y estado |
| --- | --- | --- | --- |
| K46-01 | Alta | Las rutas JSON de colaboración quedaban fuera de `isJsonWrite`. Se incluyeron en `backend/src/http.ts`. | Seis casos parametrizados con positivos, siete rechazos por ruta e instantáneas. **Cerrado.** |
| K46-02 | Media | El original ignoraba query. Se conservó el interceptor de main. | Ocho casos con query, autenticación ausente/inválida y operación válida. **Cerrado.** |
| K46-03 | Media | Cualquier 23505 de alta podía aparecer como duplicado de checklist. `checklists.service.ts` traduce solo `checklists_id_tarjeta_key`. | Duplicado real y traducción de errores de restricción simulados. PK inesperada da 500 y no muta. **Cerrado.** |
| K46-04 | Media | La suite original no fijaba la matriz HTTP ni las carreras y rollback examinados. Se añadió `backend/test/kan46-integration.e2e-spec.ts`. | 18 pruebas nuevas con snapshots, historial y bloqueos. **Cerrado.** |
| K46-05 | Baja | Duplicación de alcance de tarjeta y proyección de checklist. Se conserva la arquitectura entregada. | Las pruebas de EP-20 y de operaciones exitosas confirman las proyecciones actuales. **Observación abierta**, sin impacto funcional demostrado; consolidar al modificar esos proyectores. |
| K46-06 | Baja | Advertencia heredada por copia de parámetros SSL. Se conserva la corrección de DatabaseService presente en main. | Lint y regresión de parámetros SSL. **Cerrado.** |

## Validación reproducible

La pasada final se ejecutó en un espejo de backend y database, exportado con `git archive "$(git -c core.filemode=false write-tree)" backend database` a almacenamiento Linux WSL. Este método ejecuta exactamente el índice preparado y evita los timeouts intermitentes observados en los hooks bajo el montaje. Sin modificar el código del fixture ni los límites de tiempo.

Desde el worktree o su espejo, con dependencias del lockfile y PostgreSQL local:

```sh
(cd backend && npm ci --ignore-scripts --no-audit --no-fund)
(cd backend && ./node_modules/.bin/tsc --noEmit --incremental false)
(cd backend && npm run build && npm run lint)
(cd backend && CI=1 NO_COLOR=1 npm test)
CI=1 NO_COLOR=1 bash backend/test/run-auth-local.sh
(cd backend && npm audit --json)
git -c core.filemode=false diff --check
git -c core.filemode=false diff --cached --check
git -c core.filemode=false diff --check MERGE_HEAD
```

- Instalación reproducible de 306 paquetes. TypeScript y build correctos. Lint sin errores y sin advertencias. Auditoría npm con cero avisos.
- **31/31 unitarias** en 14 archivos. Incluye las 27 de main y las 4 originales de KAN-46.
- **122/122 HTTP** en 13 archivos. Incluye 99 casos de main, 5 de la implementación original y 18 de integración. Selectores/etiquetas 8, historial 6 y métricas 4, incluidas en el total.
- El runner configura una base efímera en loopback con TLS, CA y credenciales temporales. La suite exige la bandera de aislamiento y la URL exclusiva de pruebas antes de conectar. Las regresiones no escriben en Supabase.

## Angular ST-07 y Postman

EP-20 mantiene Checklist nullable, ítems ordenados y Comment con `authorId`, `authorName` y fecha UTC. Los adaptadores de main ya leen esas formas y conservan `selectorsVersion`. En ST-07 se deberá conectar las mutaciones por rol, reconciliar EP-20 o actualizar el estado local tras confirmación, consumir los 204 sin parseo JSON, revertir el checkbox ante error y refrescar si un resultado es incierto. La revisión de compatibilidad se hizo sobre los DTO, los adaptadores existentes y las pruebas del backend. La interfaz Angular es idéntica a main en la candidatura; quedan pendientes la implementación y el recorrido conectado de ST-07.

Para Postman queda por actualizar la clasificación de EP-29 a EP-36, habilitar su encadenamiento con recursos del fixture y añadir escenarios de medios/query, cascada y EP-37. Se requiere coordinar el cambio con la actualización pendiente de EP-25 a EP-28 y EP-37/38. Disponibilidad técnica y ejecución HTTP aislada están comprobadas; la colección queda sin cambios y sin ejecución.

## Archivos de la corrección

- `backend/src/app.module.ts`: resolución del conflicto de registro de módulos.
- `backend/src/http.ts`: clasificación centralizada de las seis escrituras nuevas.
- `backend/src/checklists/checklists.service.ts`: traducción restringida de la violación de unicidad.
- `backend/test/kan46-integration.e2e-spec.ts`: regresiones de transporte, query, historial, permisos y concurrencia.
- `backend/README.md`, `backend/docs/jira/KAN-46.md`, `backend/docs/planning/current-status.md` y este informe: estado de la candidatura.
