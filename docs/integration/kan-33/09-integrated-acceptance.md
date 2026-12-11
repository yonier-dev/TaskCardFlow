# ST09 · Regresión integrada y aceptación Angular REST

**Resultado técnico del 10 de diciembre de 2026. Parcialmente validada.** NestJS y Angular cubren **38/38 operaciones**. Pasaron las suites obligatorias aisladas y los builds de producción. El corte corrigió un P1 de búsqueda y filtros REST. Queda completar la aceptación de navegador indicada en el informe y revisar el delta local antes de cerrar ST09 o KAN-33.

## Alcance y Git

WSL Arch Linux, Node 24.22.3 y PostgreSQL 18.7. La rama `yonier` estaba limpia al inicio. `HEAD`, `main`, `yonier`, `origin/main` y `origin/yonier` referenciaban `f2130620a9da5ac122aa8dc1e00db335947e5e66` en el inventario local. El PR #29 integró ST05 con el commit `2f86fd6`. El PR #28 integró la corrección KAN-44 y el PR #27 integró ST08 y el rediseño responsive. El HEAD final conserva el mismo hash, con cambios locales de ST09 sin indexar. Se verificó `git diff --check`.

La revisión contrastó el catálogo y permisos de [REST V2.1](../../api/rest-v2.1.md), los controladores, los clientes Angular y las evidencias ST01–ST08. Los fixtures crean clústeres temporales y escuchan en loopback con TLS hacia PostgreSQL. La verificación en navegador usó el build REST con un proxy HTTP local del mismo origen y un fixture KAN-33. Demo se abrió por separado con el servidor de desarrollo Angular. Las cuentas y datos de prueba fueron ficticios.

## Matriz de las 38 operaciones

Todas las filas están implementadas en NestJS y conectadas en Angular. P indica pública, S sesión propia, A ADMIN, M MIEMBRO y O OBSERVADOR. Los archivos de dobles HTTP y Supertest identifican las suites pertinentes, incluidas comprobaciones indirectas cuando una operación prepara un caso. La columna conectada separa casos Angular ejecutados en ST09 y enlaza el corte histórico correspondiente. La aceptación manual indica recorridos previamente reportados. La columna navegador identifica observaciones de esta ejecución; **—** indica que ese nivel no se volvió a ejercer en este corte.

| Operación bajo /api/v1 | Acceso | Cliente y flujo | Dobles Angular | HTTP NestJS y PostgreSQL | Angular conectado y corte | Manual histórica | Navegador ST09 | Pendiente específico |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| EP-01 · `POST /auth/registro` | P | `AuthHttp.register` · Registro | [rest-auth](../../../frontend/tests/audit/rest-auth.test.ts) | [auth](../../../backend/test/auth.e2e-spec.ts) | ST05/ST06 como preparación · [ST01](01-http-authentication.md) | — | Alta y aviso de confirmación | Duplicado en navegador |
| EP-02 · `POST /auth/login` | P | `AuthHttp.login` · Ingreso | [rest-auth](../../../frontend/tests/audit/rest-auth.test.ts) | [auth](../../../backend/test/auth.e2e-spec.ts) | ST05/ST06 como preparación · [ST01](01-http-authentication.md) | — | 401 y posterior ingreso correcto | 429 real en UI |
| EP-03 · `POST /auth/logout` | S | `AuthHttp.logout` · Salir | [rest-auth](../../../frontend/tests/audit/rest-auth.test.ts) | [auth](../../../backend/test/auth.e2e-spec.ts) | — · [ST01](01-http-authentication.md) | — | Retorno a login | Logout con pérdida de respuesta |
| EP-04 · `GET /usuarios/me` | S | `ProfileRest.load` · Abrir perfil | [rest-profile](../../../frontend/tests/audit/rest-profile.test.ts) | [users](../../../backend/test/users.e2e-spec.ts) | ST04 · [ST04](04-profile.md) | ST04 reportada | — | Abrir perfil en navegador |
| EP-05 · `PATCH /usuarios/me` | S | `ProfileRest.update` · Guardar identidad y foto | [rest-profile](../../../frontend/tests/audit/rest-profile.test.ts) | [users](../../../backend/test/users.e2e-spec.ts) | ST04 · [ST04](04-profile.md) | ST04 reportada | — | Foto y cambio de correo en navegador |
| EP-06 · `PATCH /usuarios/me/password` | S | `ProfileRest.changePassword` · Cambiar contraseña | [rest-profile](../../../frontend/tests/audit/rest-profile.test.ts) | [users](../../../backend/test/users.e2e-spec.ts) | ST04 · [ST04](04-profile.md) | ST04 reportada | — | Cambio y aviso de sesión en navegador |
| EP-07 · `GET /tableros` | S | `BoardsHttp.inventory` · Mis tableros | [rest-boards](../../../frontend/tests/audit/rest-boards.test.ts) | [boards](../../../backend/test/boards.e2e-spec.ts) | — · [ST02](02-boards-members.md) | — | Inventario vacío y posterior alta | Filtros del inventario con archivados |
| EP-08 · `POST /tableros` | S | `BoardsHttp.create` · Alta de tablero | [rest-boards](../../../frontend/tests/audit/rest-boards.test.ts) | [boards](../../../backend/test/boards.e2e-spec.ts) | ST05/ST06 como preparación · [ST02](02-boards-members.md) | — | Tablero vacío creado | Recuperación de 409/5xx en UI |
| EP-09 · `PATCH /tableros/:boardId` | A | `BoardsHttp.rename` · Editar tablero | [rest-boards](../../../frontend/tests/audit/rest-boards.test.ts) | [boards](../../../backend/test/boards.e2e-spec.ts) | — · [ST02](02-boards-members.md) | — | — | Edición en navegador |
| EP-10 · `PATCH /tableros/:boardId/archivo` | A | `BoardsHttp.archive` · Archivar/restaurar tablero | [rest-boards](../../../frontend/tests/audit/rest-boards.test.ts) | [boards](../../../backend/test/boards.e2e-spec.ts) | — · [ST02](02-boards-members.md) | — | — | Archivo/restauración en navegador |
| EP-11 · `GET /tableros/:boardId/kanban` | A/M/O | `BoardsHttp.kanban` · Abrir Kanban | [rest-boards](../../../frontend/tests/audit/rest-boards.test.ts) | [boards](../../../backend/test/boards.e2e-spec.ts) | ST05/ST06 como preparación · [ST02](02-boards-members.md) | ST05 reportada | A/M/O y WIP persistido | Carrera al cambiar tablero en navegador |
| EP-12 · `GET /tableros/:boardId/miembros` | A | `BoardsHttp.members` · Abrir padrón | [rest-boards](../../../frontend/tests/audit/rest-boards.test.ts) | [members](../../../backend/test/members.e2e-spec.ts) | — · [ST02](02-boards-members.md) | — | Padrón ADMIN | Pérdida de rol con diálogo abierto |
| EP-13 · `POST /tableros/:boardId/miembros` | A | `BoardsHttp.addMember` · Incorporar cuenta | [rest-boards](../../../frontend/tests/audit/rest-boards.test.ts) | [members](../../../backend/test/members.e2e-spec.ts) | ST05/ST06 como preparación · [ST02](02-boards-members.md) | — | Alta de OBSERVADOR | Duplicado en UI |
| EP-14 · `PATCH /tableros/:boardId/miembros/:userId` | A | `BoardsHttp.changeRole` · Cambiar rol | [rest-boards](../../../frontend/tests/audit/rest-boards.test.ts) | [members](../../../backend/test/members.e2e-spec.ts) | — · [ST02](02-boards-members.md) | — | OBSERVADOR → MIEMBRO | Pérdida de rol sin renavegar |
| EP-15 · `DELETE /tableros/:boardId/miembros/:userId` | A | `BoardsHttp.removeMember` · Retirar miembro | [rest-boards](../../../frontend/tests/audit/rest-boards.test.ts) | [members](../../../backend/test/members.e2e-spec.ts) | — · [ST02](02-boards-members.md) | — | — | Retiro en navegador |
| EP-16 · `GET /tableros/:boardId/listas/archivadas` | A/M | `ListsHttp.archived` · Listas archivadas | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [lists](../../../backend/test/lists.e2e-spec.ts) | — · [ST03](03-lists-cards-kanban.md) | — | Vista archivadas | Acceso MIEMBRO en navegador |
| EP-17 · `POST /tableros/:boardId/listas` | A | `ListsHttp.create` · Crear lista | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [lists](../../../backend/test/lists.e2e-spec.ts) | ST05/ST06 como preparación · [ST03](03-lists-cards-kanban.md) | — | Dos listas, una con WIP | Validaciones negativas en UI |
| EP-18 · `PATCH /listas/:listId` | A | `ListsHttp.edit` · Editar lista | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [lists](../../../backend/test/lists.e2e-spec.ts) | ST05 como preparación · [ST03](03-lists-cards-kanban.md) | — | Renombre | Reducir WIP en navegador |
| EP-19 · `PATCH /listas/:listId/archivo` | A | `ListsHttp.archive` · Archivar/restaurar lista | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [lists](../../../backend/test/lists.e2e-spec.ts) | — · [ST03](03-lists-cards-kanban.md) | — | Archivo y restauración | Restauración sobreocupada en navegador |
| EP-20 · `GET /tarjetas/:cardId` | A/M/O | `CardsHttp.detail` · Abrir detalle | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [cards](../../../backend/test/cards.e2e-spec.ts) | ST05/ST06 como preparación · [ST03](03-lists-cards-kanban.md) | — | Detalle A/M/O | Carrera entre dos detalles en navegador |
| EP-21 · `POST /listas/:listId/tarjetas` | A/M | `CardsHttp.create` · Crear tarjeta | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [cards](../../../backend/test/cards.e2e-spec.ts) | ST05/ST06 como preparación · [ST03](03-lists-cards-kanban.md) | — | Alta y WIP | Alta MIEMBRO en navegador |
| EP-22 · `PATCH /tarjetas/:cardId` | A/M | `CardsHttp.edit` · Editar texto | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [cards](../../../backend/test/cards.e2e-spec.ts) | — · [ST03](03-lists-cards-kanban.md) | — | — | Edición MIEMBRO en navegador |
| EP-23 · `DELETE /tarjetas/:cardId` | A | `CardsHttp.remove` · Retirar tarjeta | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [cards](../../../backend/test/cards.e2e-spec.ts) | ST05 como preparación · [ST03](03-lists-cards-kanban.md) | — | — | Retiro en navegador |
| EP-24 · `PATCH /tarjetas/:cardId/mover` | A | `CardsHttp.move` · Diálogo y arrastre de tarjeta | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [cards](../../../backend/test/cards.e2e-spec.ts) | ST05 · [ST05](05-card-movement.md) | ST05 reportada | Diálogo a destino vacío, WIP 1/1 | Gesto de arrastre y conflicto en navegador |
| EP-25 · `PUT /tarjetas/:cardId/selectores` | A | `CardsHttp.replaceSelectors` · Selectores en detalle | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [selectors-labels](../../../backend/test/selectors-labels.e2e-spec.ts) | ST06 · [ST06](06-selectors-labels.md) | — | Responsable y prioridad | Vencimiento y conflicto de revisión en navegador |
| EP-26 · `POST /tableros/:boardId/etiquetas` | A | `LabelsHttp.create` · Alta de etiqueta | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [selectors-labels](../../../backend/test/selectors-labels.e2e-spec.ts) | ST06 · [ST06](06-selectors-labels.md) | — | — | Catálogo en navegador |
| EP-27 · `PATCH /etiquetas/:labelId` | A | `LabelsHttp.edit` · Editar etiqueta | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [selectors-labels](../../../backend/test/selectors-labels.e2e-spec.ts) | ST06 · [ST06](06-selectors-labels.md) | — | — | Catálogo en navegador |
| EP-28 · `DELETE /etiquetas/:labelId` | A | `LabelsHttp.remove` · Baja de etiqueta | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [selectors-labels](../../../backend/test/selectors-labels.e2e-spec.ts) | ST06 · [ST06](06-selectors-labels.md) | — | — | Cascada visible en navegador |
| EP-29 · `POST /tarjetas/:cardId/checklist` | A | `CollaborationHttp.createChecklist` · Crear checklist | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [checklists-comments](../../../backend/test/checklists-comments.e2e-spec.ts) | — · [ST07](07-checklist-comments.md) | — | Alta ADMIN | Colisión de checklist en UI |
| EP-30 · `PATCH /checklists/:checklistId` | A | `CollaborationHttp.renameChecklist` · Renombrar checklist | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [checklists-comments](../../../backend/test/checklists-comments.e2e-spec.ts) | — · [ST07](07-checklist-comments.md) | — | — | Renombre en navegador |
| EP-31 · `DELETE /checklists/:checklistId` | A | `CollaborationHttp.removeChecklist` · Eliminar checklist | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [checklists-comments](../../../backend/test/checklists-comments.e2e-spec.ts) | — · [ST07](07-checklist-comments.md) | — | — | Baja en navegador |
| EP-32 · `POST /checklists/:checklistId/items` | A | `CollaborationHttp.createItem` · Añadir ítem | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [checklists-items-comments](../../../backend/test/checklists-items-comments.e2e-spec.ts) | — · [ST07](07-checklist-comments.md) | — | Alta ADMIN | Concurrencia en UI |
| EP-33 · `PATCH /items/:itemId` | A | `CollaborationHttp.editItem` · Editar ítem | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [checklists-items-comments](../../../backend/test/checklists-items-comments.e2e-spec.ts) | — · [ST07](07-checklist-comments.md) | — | — | Edición en navegador |
| EP-34 · `PATCH /items/:itemId/estado` | A/M | `CollaborationHttp.setItemCompleted` · Marcar ítem | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [checklists-items-comments](../../../backend/test/checklists-items-comments.e2e-spec.ts) | — · [ST07](07-checklist-comments.md) | — | MIEMBRO marca, OBSERVADOR sin control activo | Reversión por error en navegador |
| EP-35 · `DELETE /items/:itemId` | A | `CollaborationHttp.removeItem` · Eliminar ítem | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [checklists-items-comments](../../../backend/test/checklists-items-comments.e2e-spec.ts) | — · [ST07](07-checklist-comments.md) | — | — | Retiro de ítem en navegador |
| EP-36 · `POST /tarjetas/:cardId/comentarios` | A/M | `CollaborationHttp.createComment` · Publicar comentario | [rest-kanban](../../../frontend/tests/audit/rest-kanban.test.ts) | [checklists-items-comments](../../../backend/test/checklists-items-comments.e2e-spec.ts) | — · [ST07](07-checklist-comments.md) | — | ADMIN/MIEMBRO publican, OBSERVADOR lee | Red perdida y borrador en navegador |
| EP-37 · `GET /tableros/:boardId/historial` | A | `BoardsHttp.history` · Abrir historial | [rest-boards](../../../frontend/tests/audit/rest-boards.test.ts) | [history](../../../backend/test/history.e2e-spec.ts) | — · [ST08](08-history-metrics.md) | — | Eventos recientes en orden | Actor legado y fallo recuperable en navegador |
| EP-38 · `GET /tableros/:boardId/metricas` | A | `BoardsHttp.metrics` · Abrir métricas | [rest-boards](../../../frontend/tests/audit/rest-boards.test.ts) | [metrics](../../../backend/test/metrics.e2e-spec.ts) | — · [ST08](08-history-metrics.md) | — | Lista vacía y distribución con filtro activo | Fallo y reintento en navegador |

## Matriz de aceptación por dominio

| Dominio | Evidencia de ST09 | Aceptación pendiente |
| --- | --- | --- |
| Identidad y sesiones | Navegador con registro, rechazo de credencial, login y salida. ST04 conectado validó identidad/foto y cambio de contraseña con revocación. Dobles de foco/expiración, generaciones, memoria de sesión y reconciliación sin repetir PATCH. Suite HTTP con caducidad, revocación y errores genéricos. | Foto, cambio de correo/contraseña, revocación y pérdida de conectividad en el navegador. |
| Tableros y autorización | Alta e inventario en navegador; administrador añade OBSERVADOR y lo cambia a MIEMBRO. Se abrió el tablero en las tres vistas de rol. HTTP y dobles cubren archivo/restauración, rol vigente, cuentas ajenas, purga y respuestas tardías. | Archivo/restauración, retiro, cuenta ajena y cambio de rol con el diálogo abierto en navegador. |
| Kanban | Navegador con alta de listas, cambio de nombre, archivo/restauración, alta de tarjeta y movimiento por diálogo a lista vacía. ST05 conectado y HTTP validaron orden EP-11, anclas obsoletas, no-op, WIP lleno/sobreocupado, concurrencia y resultado incierto sin duplicados. | Arrastre físico simulado, anclas y carreras con dos ventanas. |
| Colaboración | Navegador con selección de responsable y prioridad, alta de checklist, ítem y comentario. MIEMBRO completó el ítem y comentó, con ausencia de los controles administrativos comprobados. OBSERVADOR leyó el detalle y el ítem estaba deshabilitado. ST06 conectado y HTTP cubrieron etiquetas, selectores, vencimientos, cascada y revisión concurrente. | Vencimiento, catálogo y recuperación ante conflictos en UI. |
| Búsqueda, historial y métricas | Búsqueda REST corregida. Navegador comprobó combinación de búsqueda y prioridades, criterios OR, no coincidencias, limpieza y bloqueo de movimiento filtrado. Las métricas conservaron distribución y WIP 1/1 pese a ocultar la tarjeta. Historial mostró cinco eventos en orden inverso de creación. HTTP cubrió actor legado null, aislamiento y métricas del conjunto completo. | Actor legado y reintento de informes en navegador. |
| Resiliencia | HTTP aislado con 400/401/403/404/409/429 y 503 genérico, además de 412/428 de selectores. Dobles con error de red, resultado incierto, respuestas tardías, cambio de ámbito y relectura sin repetir escrituras. ST05 simula pérdida de respuesta sobre HTTP real. | Repetir fallos representativos y cambio de ámbito con dos ventanas. |
| Demo | Suite de servicios A–D y M01. Navegador con registro ficticio, ingreso, alta y apertura de tablero Demo y búsqueda que oculta otros resultados. Origin y fuente separados del recorrido REST. | Regresión completa de interacción Demo en plataformas objetivo. |

## Ejecuciones observadas

| Directorio y comando | Resultado | Tiempo de pared |
| --- | --- | --- |
| Frontend · `./node_modules/.bin/tsc --noEmit -p tsconfig.app.json` | Aprobado | 1,9 s |
| Frontend · `node --enable-source-maps --import ./tests/audit/load-typescript.mjs --test ./tests/audit/*.test.ts` | Base 94 aprobadas/3 omitidas; corregida 95 aprobadas/3 omitidas. 0 fallidas y 0 canceladas en ambas. Las omisiones son los tres casos conectados ejecutados aparte. | 20,0 s base; 20,4 s corregida |
| Frontend · `npm run build -- --configuration production --output-path dist/st09-demo` | Demo producción aprobado sin advertencias. Paquete inicial 351,99 kB. | 4,8 s |
| Frontend · `npm run build -- --configuration production,rest` | REST producción aprobado sin advertencias. Paquete inicial 352,00 kB. | 4,5 s |
| Raíz y frontend · `KAN33_FIXTURE_PORT=47322 bash frontend/tests/integration/run-auth-rest-local.sh`; en frontend, `KAN33_FIXTURE_PORT=47322 KAN33_ST04_CONNECTED=1 node --import ./tests/audit/load-typescript.mjs --test tests/audit/rest-profile.test.ts` | 12 aprobadas (11 con dobles y 1 conectada), 0 fallidas/omitidas/canceladas. | 9,2 s del test |
| Raíz · `KAN33_FIXTURE_PORT=39175 bash frontend/tests/integration/run-movement-rest-local.sh` | 1 conectada aprobada, 0 fallidas/omitidas/canceladas. | 14,5 s |
| Raíz · `KAN33_FIXTURE_PORT=39176 bash frontend/tests/integration/run-selectors-rest-local.sh` | 1 conectada aprobada, 0 fallidas/omitidas/canceladas. | 15,4 s |
| Backend · `./node_modules/.bin/tsc --noEmit --incremental false` | Aprobado | 4,0 s |
| Backend · `npm run lint` | 0 errores, 0 advertencias | 0,6 s |
| Backend · `npm run build` | Aprobado | 2,5 s |
| Backend · `npm test` | 15 archivos, 42 aprobadas, 0 fallidas/omitidas/canceladas. | 2,6 s |
| Raíz · `CI=1 NO_COLOR=1 bash backend/test/run-auth-local.sh` | 14 archivos, 165 HTTP/integración aprobadas, 0 fallidas/omitidas/canceladas. | 21,0 s |
| Raíz · `node backend/test/validate-postman.mjs` | Validador estático aprobado. 38 fichas, 18 escenarios y 40 pasos enlazados. La colección clasifica 24 disponibles, 6 externas y 8 pendientes. | Incluido en una invocación de menos de 1 s |
| Raíz · `git diff --check` | Aprobado | Menos de 1 s |

Dos primeros intentos del lanzador de comandos finalizaron antes de ejecutar el runner HTTP y el validador por un retorno de carro en la última línea enviada desde PowerShell. Las invocaciones repetidas arriba finalizaron correctamente. El servidor de desarrollo Demo notificó que el preempaquetado estaba inactivo con la caché deshabilitada. Los dos builds de producción finalizaron sin avisos. La ejecución Postman fue de estructura y scripts; el HTTP real de este corte corresponde a Supertest, los runners Angular y el navegador.

## Hallazgos, corrección y vacíos

- **P1 corregido — F60–F62 ausentes en REST.** En la base, abrir como ADMIN un tablero REST con una tarjeta mostraba el Kanban sin búsqueda ni filtros. Demo sí mostraba los controles. La ruta REST carga `BoardContextView`, cuya plantilla iteraba directamente sobre `list.cards` y omitía los controles ya implementados en la vista Demo. Se conectaron los criterios existentes a una proyección local de EP-11, con alcance por tablero, descarte de asociaciones obsoletas y pausa de movimiento durante el filtrado. El snapshot íntegro sigue alimentando WIP, métricas, permisos y orden. Se usaron los estilos existentes y se declararon las áreas en la rejilla efectiva del tablero REST. No hubo cambios de API, modelo de datos, dependencias ni presupuestos. La regresión comprueba título/descripción normalizados, OR y AND, limpieza, cambios de catálogo/tablero y conservación de WIP y orden. Se repitió el recorrido en el build corregido.
- **P3 — trazabilidad desactualizada.** Las referencias vigentes a 37/38 en main y al PR #29 pendiente contradecían el historial. Se actualizaron los documentos de entrada y la matriz, preservando los resultados históricos de ST04, ST05 y ST08.
- **P3 — evidencia solapada.** ST04 vuelve a ejecutar 11 dobles presentes en la auditoría. ST05/ST06 ejercen operaciones de preparación y Supertest cubre variantes adicionales de colaboración. Los conteos se reportan por suite para evitar sumar las repeticiones como cobertura independiente.
- **P3 — huecos de aceptación.** Los escenarios detallados de ST07 y ST08 tienen servicio simulado/HTTP y una muestra real en navegador. Persiste la necesidad de recorrer errores y recuperación de esas pantallas con sesiones concurrentes. Las omisiones de Postman y la verificación del proxy corresponden a los cortes de API y entrega.

No se observó un P0 ni otro P1 abierto en el alcance ejecutado. Los casos pendientes mantienen el estado de aceptación parcial.

## Criterios de cierre y próximos pasos

| Criterio | Resultado |
| --- | --- |
| Cobertura Angular 38/38, backend y contrato | Verificado por trazabilidad, suites y muestra de navegador. |
| Roles y recorridos críticos | Evidencia A/M/O, permisos backend y aislamiento. Aceptación de navegador parcial. |
| P0/P1 conocidos | P1 de filtros corregido y verificado. |
| Suites obligatorias y builds sin advertencias | Aprobados en entorno aislado. |
| Omisiones, documentación y diff | Omisiones justificadas, evidencias diferenciadas y diff limpio de errores de formato. |
| Aceptación restante | Pendiente revisar el delta local y repetir los recorridos de abajo. |

Antes de la entrega del 11 de diciembre a las 3:00 p. m., revisar el P1 y ejecutar primero los escenarios de archivo/restauración de tablero, acceso ajeno y pérdida de rol durante una petición. Después recorrer arrastre intra/interlista, sesión revocada, fallo de red tras escritura y relectura sin duplicados. Completar el paso de perfil/foto, el actor histórico legado y los estados de error de los informes. Accesibilidad formal, compatibilidad, proxy y destino de entrega mantienen sus propios criterios.

ST09 y KAN-33 quedan parcialmente validadas. La cobertura de implementación está completa y la aceptación pendiente está delimitada. KAN-34, KAN-35, KAN-48, KAN-49 y KAN-51 mantienen su alcance. El trabajo se realizó en el checkout local, sin commit, push, merge, despliegue ni cambios en Jira, Supabase u otros servicios externos.

## Aceptación manual de la corrección P1

Validación reportada por Yonier Vega después de la
auditoría automatizada ST09.

Resultado: 12/12 comprobaciones aprobadas.

| Comprobación | Resultado |
| --- | --- |
| Controles de búsqueda y filtros REST | Aprobado |
| Búsqueda por título y descripción | Aprobado |
| Filtros de prioridad | Aprobado |
| Filtros de responsables y etiquetas | Aprobado |
| Combinación de búsqueda y filtros | Aprobado |
| Estado sin coincidencias | Aprobado |
| Conservación de ocupación WIP | Aprobado |
| Conservación de métricas | Aprobado |
| Bloqueo de movimiento con filtros | Aprobado |
| Recuperación al limpiar filtros | Aprobado |
| Limpieza al cambiar de tablero | Aprobado |
| Visualización responsive móvil | Aprobado |

La corrección P1 queda aceptada manualmente.

Esta aceptación no implica el cierre integral de ST09,
KAN-33, KAN-34 ni KAN-35. Los recorridos transversales
pendientes conservan su estado.

La visualización móvil fue reportada por el responsable;
no se acredita una prueba en dispositivo físico.
