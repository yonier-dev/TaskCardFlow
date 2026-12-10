# Inventario Angular y trazabilidad REST

Corte `yonier@84bd8fe`. Se cuentan ocho servicios mock, 49 métodos públicos declarados, dos proyecciones públicas de lectura (AuthMock.user y BoardsMock.boards) y dos observables de eventos. Se excluyen constructores, métodos privados y helpers libres. Hay diez componentes y dos guards con inyección directa de mocks. Los consumidores indirectos se detallan por flujo.

| Servicio | Métodos públicos | Consumidores y estado |
| --- | --- | --- |
| [AuthMock](../../src/app/mocks/auth.mock.ts) | 7 · register, login, updateProfile, changePassword, registeredUserByEmail, registeredUserById, signOut | Auth, Boards, Kanban, Profile y guard de sesión. Cuentas y sesión en señales; user derivado. BoardsMock usa el directorio simulado y CardActivityMock resuelve nombres. |
| [BoardsMock](../../src/app/mocks/boards.mock.ts) | 10 · activeBoard, historyFor, membersFor, peopleForCards, addMember, changeMemberRole, removeMember, create, rename, setArchived | Boards, Kanban, Members, CardDialog, CardActivity, BoardHistory y guard de tablero. Inventario derivado por usuario, roles por tablero y memberRemoved$; otros mocks consultan ámbito y rol. |
| [ListsMock](../../src/app/mocks/lists.mock.ts) | 5 · initialize, listsFor, create, edit, setArchived | Kanban, CardsMock y BoardMetricsMock. Map por tablero, separación de listas activas y archivadas en la vista. |
| [CardsMock](../../src/app/mocks/cards.mock.ts) | 9 · initialize, cardsFor, activeCard, isFull, move, create, edit, updateSelectors, remove | Kanban, CardDialog, CardActivityMock y BoardMetricsMock. Map por tablero/lista; suscripciones a memberRemoved$ y removed$ depuran asociaciones. |
| [LabelsMock](../../src/app/mocks/labels.mock.ts) | 4 · labelsFor, create, edit, remove | Kanban, CardDialog, CardLabels y CardsMock. Catálogo por tablero y removed$ para cascada local. |
| [CardActivityMock](../../src/app/mocks/card-activity.mock.ts) | 11 · checklist, commentsFor, authorName, createChecklist, renameChecklist, removeChecklist, addItem, editItem, setCompleted, removeItem, publish | CardActivity. Map de checklist y comentarios, progreso derivado y validación por rol. |
| [HistoryMock](../../src/app/mocks/history.mock.ts) | 2 · record, entries | BoardsMock, ListsMock, CardsMock, LabelsMock y CardActivityMock. Eventos en señal por tablero, BoardHistory los recibe vía BoardsMock. |
| [BoardMetricsMock](../../src/app/mocks/board-metrics.mock.ts) | 1 · forBoard | BoardMetrics. Agregación pura de listas activas y sus tarjetas. |

Los tipos de vista están en [models](../../src/app/models/) y las formas simuladas de identidad, resultados e historial en los mocks enlazados. [app.config](../../src/app/app.config.ts) ya registra HttpClient, Router y manejo de errores global. [Rutas](../../src/app/app.routes.ts) carga login y registro por ruta, protege /boards y /boards/:boardId con sesión y suma el guard de tablero activo en la segunda. Raíz y comodín van a login, design-system es público y Profile se abre como diálogo. Kanban convierte parámetros de ruta en señal, y las plantillas leen computed. Auth usa formularios, pending y cancelación de login; Profile actualiza identidad síncronamente y cancela cambio de contraseña al cerrar. El resto de lecturas derivadas y mutaciones son síncronas, con booleanos, null o resultados discriminados que alimentan errores y avisos de formulario. Los handlers de escritura y las cargas de apertura pasan a petición asíncrona; computed sigue siendo lectura pura de estado ya cargado. Conservar validaciones de forma y foco actuales y tratar las respuestas de autorización, relaciones, tamaño y consistencia como confirmación del servidor.

## Matriz de las 38 operaciones

Rutas relativas a /api/v1. P es público, S sesión propia y A/M/O roles ADMIN, MIEMBRO y OBSERVADOR. **Local** corresponde a los 20 decoradores registrados en [AppModule](../../../backend/src/app.module.ts) con evidencia del [bloque B](../../../backend/docs/integration/kan-48/08-integrated-validation.md). **Pendiente** identifica 12 rutas ausentes. **Externa** identifica seis rutas ausentes con antecedente externo en el [inventario](../../../backend/docs/integration/kan-48/01-rest-inventory.md). Las formas exactas y códigos se rigen por el [contrato V2.1](../../../backend/docs/api-contract.md).

| EP | Unidades | Método y ruta | Acceso | Disponibilidad | Mock y consumidor | Entrada → salida | Integración |
| --- | --- | --- | --- | --- | --- | --- | --- |
| EP-01 | F01 | `POST /auth/registro` | P | Local | AuthMock.register → Auth.submit | name:Nombre120, email:Email, password:ClaveNueva. → 201 User | Mostrar confirmación y llevar a login |
| EP-02 | F02 | `POST /auth/login` | P | Local | AuthMock.login → Auth.submit | email:Email, password:ClaveActual. → 200 Login | Abrir sesión en memoria |
| EP-03 | F03 | `POST /auth/logout` | S | Local | AuthMock.signOut → Boards, Kanban | Sin cuerpo. → 204 | Revocar sid y limpiar proyecciones |
| EP-04 | F04, F06 | `GET /usuarios/me` | S | Pendiente | AuthMock.user → requireDemoSession, Profile.open | Sin cuerpo. → 200 User | Validar identidad propia con sesión vigente cuando esté disponible |
| EP-05 | F08 | `PATCH /usuarios/me` | S | Pendiente | AuthMock.updateProfile → Profile.saveProfile, choosePhoto | name?:Nombre120, email?:Email, photo?:Foto nullable, currentPassword?:ClaveActual (condicional). → 200 User | PATCH de campos cambiados y actualizar identidad |
| EP-06 | F10 | `PATCH /usuarios/me/password` | S | Pendiente | AuthMock.changePassword → Profile.savePassword | currentPassword:ClaveActual, newPassword:ClaveNueva, confirmPassword:ClaveNueva. → 204 | Confirmar 204 y cerrar sesión |
| EP-07 | F11 | `GET /tableros` | S | Local | BoardsMock.boards → Boards, requireActiveBoard | Sin cuerpo. → 200 BoardSummary[] | Cargar inventario y filtrar activos/archivados localmente |
| EP-08 | F14 | `POST /tableros` | S | Local | BoardsMock.create → Boards.submit | name:Nombre120. → 201 BoardSummary | Insertar resumen confirmado; tablero vacío |
| EP-09 | F15 | `PATCH /tableros/:boardId` | A | Local | BoardsMock.rename → Boards.submit | name:Nombre120. → 200 BoardSummary | Reemplazar resumen por ID |
| EP-10 | F16, F17 | `PATCH /tableros/:boardId/archivo` | A | Local | BoardsMock.setArchived → Boards.submit | archived:boolean. → 200 BoardSummary | Mover entre vistas y purgar snapshot activo |
| EP-11 | F18, F21, F26, F32, F40, F45 | `GET /tableros/:boardId/kanban` | A/M/O | Local | BoardsMock.activeBoard, peopleForCards; ListsMock.listsFor; CardsMock.cardsFor, isFull; LabelsMock.labelsFor → Kanban, CardDialog, CardLabels, requireActiveBoard | Sin cuerpo. → 200 Kanban | Aplicar snapshot agrupado, catálogos y capacidad |
| EP-12 | F20 | `GET /tableros/:boardId/miembros` | A | Local | BoardsMock.membersFor → Members.open | Sin cuerpo. → 200 Member[] | Cargar padrón bajo demanda solo ADMIN |
| EP-13 | F22 | `POST /tableros/:boardId/miembros` | A | Local | BoardsMock.addMember → Members.addMember | email:Email, role:Role. → 201 Member | Actualizar padrón y refrescar personas |
| EP-14 | F24 | `PATCH /tableros/:boardId/miembros/:userId` | A | Local | BoardsMock.changeMemberRole → Members.updateRole | role:Role. → 200 Member | Usar userId en URL y reconciliar permisos |
| EP-15 | F25 | `DELETE /tableros/:boardId/miembros/:userId` | A | Local | BoardsMock.removeMember → Members.confirmRemoval | Sin cuerpo. → 204 | Usar userId; recargar padrón, personas y tarjetas |
| EP-16 | F26 | `GET /tableros/:boardId/listas/archivadas` | A/M | Local | ListsMock.listsFor → Kanban.archived | Sin cuerpo. → 200 List[] | Carga separada al abrir archivadas |
| EP-17 | F28 | `POST /tableros/:boardId/listas` | A | Local | ListsMock.create → Kanban.save | name:Nombre120, wipLimit:WipLimit. → 201 List | Refrescar Kanban y mostrar lista vacía |
| EP-18 | F29 | `PATCH /listas/:listId` | A | Local | ListsMock.edit → Kanban.save | name?:Nombre120, wipLimit?:WipLimit. → 200 List | Refrescar capacidad sin expulsar tarjetas |
| EP-19 | F30, F31 | `PATCH /listas/:listId/archivo` | A | Local | ListsMock.setArchived → Kanban.save, restore | archived:boolean. → 200 List | Invalidar Kanban y archivadas |
| EP-20 | F33, F51, F58 | `GET /tarjetas/:cardId` | A/M/O | Local | CardsMock.cardsFor/activeCard; CardActivityMock.checklist, commentsFor, authorName → CardDialog.open, CardActivity | Sin cuerpo. → 200 CardDetail | Cargar detalle y conservar controles de lectura por rol |
| EP-21 | F34 | `POST /listas/:listId/tarjetas` | A/M | Local | CardsMock.create → CardDialog.submit | title:Título, description:TextoNullable. → 201 Card | Actualizar lista y WIP contra servidor |
| EP-22 | F35 | `PATCH /tarjetas/:cardId` | A/M | Local | CardsMock.edit → CardDialog.submit | title?:Título, description?:TextoNullable. → 200 Card | PATCH textual disperso; reconciliar detalle |
| EP-23 | F36 | `DELETE /tarjetas/:cardId` | A | Local | CardsMock.remove → CardDialog.submit | Sin cuerpo. → 204 | Tras 204 quitar vista activa y releer Kanban |
| EP-24 | F39 | `PATCH /tarjetas/:cardId/mover` | A | Pendiente | CardsMock.move → Kanban.submitMove, drop | sourceId:UUID, destinationId:UUID, beforeId:UUID nullable. → 200 MoveResult | Un comando por ambas entradas; aplicar listas implicadas |
| EP-25 | F44 | `PUT /tarjetas/:cardId/selectores` | A | Externa | CardsMock.updateSelectors → CardDialog.applySelectors | assigneeIds:UUID[], labelIds:UUID[], dueDate:Fecha nullable, priority:Priority nullable. If-Match obligatorio según la revisión capturada en sección 6. → 200 Card | Enviar reemplazo completo con If-Match capturado |
| EP-26 | F48 | `POST /tableros/:boardId/etiquetas` | A | Externa | LabelsMock.create → CardLabels.save | name:Nombre80, color:Color. → 201 Label | Actualizar catálogo; asociación sigue en borrador |
| EP-27 | F49 | `PATCH /etiquetas/:labelId` | A | Externa | LabelsMock.edit → CardLabels.save | name?:Nombre80, color?:Color. → 200 Label | Actualizar por ID |
| EP-28 | F50 | `DELETE /etiquetas/:labelId` | A | Externa | LabelsMock.remove → CardLabels.confirmDeletion | Sin cuerpo. → 204 | Releer catálogos y tarjetas; retirar solo selección inválida |
| EP-29 | F53 | `POST /tarjetas/:cardId/checklist` | A | Pendiente | CardActivityMock.createChecklist → CardActivity.saveChecklist | name:Nombre120. → 201 Checklist | Aplicar checklist confirmado |
| EP-30 | F53 | `PATCH /checklists/:checklistId` | A | Pendiente | CardActivityMock.renameChecklist → CardActivity.saveChecklist | name:Nombre120. → 200 Checklist | Mantener orden de ítems |
| EP-31 | F54 | `DELETE /checklists/:checklistId` | A | Pendiente | CardActivityMock.removeChecklist → CardActivity.confirmRemoval | Sin cuerpo. → 204 | Limpiar checklist y preservar comentarios |
| EP-32 | F55 | `POST /checklists/:checklistId/items` | A | Pendiente | CardActivityMock.addItem → CardActivity.saveItem | description:TextoRequerido. → 201 Item | Actualizar detalle y progreso |
| EP-33 | F55 | `PATCH /items/:itemId` | A | Pendiente | CardActivityMock.editItem → CardActivity.saveItem | description:TextoRequerido. → 200 Item | Actualizar texto sin alterar estado |
| EP-34 | F56 | `PATCH /items/:itemId/estado` | A/M | Pendiente | CardActivityMock.setCompleted → CardActivity.toggle | completed:boolean. → 200 Item | Enviar booleano; restaurar visual en error |
| EP-35 | F57 | `DELETE /items/:itemId` | A | Pendiente | CardActivityMock.removeItem → CardActivity.confirmRemoval | Sin cuerpo. → 204 | Quitar tras 204 y actualizar progreso |
| EP-36 | F59 | `POST /tarjetas/:cardId/comentarios` | A/M | Pendiente | CardActivityMock.publish → CardActivity.publish | content:TextoRequerido. → 201 Comment | Usar autor confirmado y preservar borrador ante error |
| EP-37 | F63 | `GET /tableros/:boardId/historial` | A | Externa | BoardsMock.historyFor, HistoryMock.entries → BoardHistory.open | Sin cuerpo. → 200 Activity[] | Cargar historial ADMIN al abrir; servidor registra eventos |
| EP-38 | F65 | `GET /tableros/:boardId/metricas` | A | Externa | BoardMetricsMock.forBoard → BoardMetrics.open | Sin cuerpo. → 200 Metrics | Cargar métricas ADMIN sin criterios de búsqueda |

## Operaciones locales y de demostración

Las 20 unidades locales son F05, F07, F09, F12, F13, F23, F27, F37, F38, F41, F42, F43, F46, F47, F52, F60, F61, F62, F66, F69. Las tres unidades de demostración o navegación son F19, F67, F68. Sus consumidores y casos se detallan en la [matriz funcional](../../../backend/docs/rest-v2-evidence/10-coverage-matrix.md) y sus clasificaciones vigentes en la [sección 10 del contrato](../../../backend/docs/api-contract.md#10-integración-aceptación-y-trazabilidad-de-69-unidades).

- Búsqueda, normalización, filtros combinados, conteo, selección de vista/elemento, orden de presentación, expansión, foco, overlays y mensajes se calculan sobre el snapshot autorizado. Se mantiene OR dentro de categoría, AND entre categorías y el día del navegador para plazos, con visualización de dueAt en UTC.
- La interacción de arrastre, previsualización, selección de destino/ancla y cancelación son locales. Solo la confirmación de movimiento llama a EP-24. Los filtros jamás se usan para deducir posiciones o construir un snapshot parcial.
- Seleccionar/quitar etiquetas y responsables, validar formularios, previsualizar foto con FileReader, confirmar claves y editar borradores son locales hasta enviar la operación correspondiente. El progreso de checklist y los valores visuales de métricas se derivan del DTO recibido.
- initialize de listas/tarjetas y directorio de cuentas simuladas son auxiliares de demo. EP-08 crea un tablero vacío, EP-13 resuelve la cuenta por correo en servidor y EP-20 aporta authorName. HistoryMock.record queda en demo; las mutaciones REST registran eventos en servidor. Los Subjects de cascada demo se sustituyen en el flujo REST por invalidación de proyecciones afectadas.
