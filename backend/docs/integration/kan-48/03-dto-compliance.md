# ST-03 · Correspondencia de DTO

[Índice](README.md) · [Contrato V2.1, §§4, 6 y 7](../../api-contract.md) · [Inventario por EP](01-rest-inventory.md)

Se cotejaron campos, nulabilidad y mapeo en la frontera HTTP. Los modelos Angular son de demostración y se examinaron por lectura. Los alias de PostgreSQL y los nombres locales se aceptan cuando la proyección REST satisface el contrato. La conformidad del formato observado en backend no acredita consumo HTTP desde Angular.

## Entradas

| EP | Entrada y reglas observadas | Evidencia y estado |
| --- | --- | --- |
| 01–02 | Registro exige name/email/password; login exige email/password. Trim de nombre y correo; correo en minúsculas, clave sin trim y longitud por puntos de código. | Conforme. [auth.dto](../../../src/auth/auth.dto.ts) y [suite de identidad](../../../test/auth.e2e-spec.ts). |
| 03, 07, 11, 12, 15, 16, 20, 23 | Sin cuerpo. Los UUID de ruta se normalizan a minúsculas, y userId designa cuenta al administrar membresía. | Forma conforme en código y casos de las suites. El incumplimiento de query params se registra en ST-02. |
| 08–10 | name obligatorio y canónico en alta/renombre; archived booleano obligatorio en archivo. | Conforme. [boards.dto](../../../src/boards/boards.dto.ts). |
| 13–14 | Alta exige email y Role; cambio exige Role exacto ADMIN, MIEMBRO u OBSERVADOR. | Conforme. [members.dto](../../../src/members/members.dto.ts). |
| 17–19 | Alta con name y wipLimit requerido nullable, PATCH disperso de esos campos, archivo con archived obligatorio. Límite entero positivo hasta 2 147 483 647; category de solo lectura. | Conforme. [lists.dto](../../../src/lists/lists.dto.ts) y [tests de listas](../../../test/lists.e2e-spec.ts). |
| 21–22 | Alta exige title y description nullable; edición dispersa, omisión conserva y description blanca se convierte en null. Título válido hasta 200 unidades UTF-16. | Conforme. [cards.dto](../../../src/cards/cards.dto.ts) y [suite](../../../test/cards.e2e-spec.ts). |
| 04–06 | Lectura propia, PATCH disperso de perfil con photo nullable y credencial condicional, y cambio con credencial actual/nueva. | Pendiente. No hay controlador en HEAD. ProfileInput local no representa la reautenticación y el formulario no acredita validación de bytes de servidor. F-02. |
| 24 | sourceId, destinationId y beforeId nullable. | Pendiente API. Contrastar el gesto de Angular con MoveResult y estados obsoletos. F-03. |
| 25–28 | Reemplazo completo de dos arrays UUID, fecha civil y prioridad nullable con If-Match; alta/edición de etiqueta con color canónico. | Código externo. CardSelectors local admite labelIds omitido y dueDate vacía. Adaptar a array requerido y null sin perder la revisión original. F-05, F-07. |
| 29–36 | Nombre, description, completed o content según operación. | Escrituras pendientes. Lecturas en EP-20 verificadas. F-04. |
| 37–38 | Lecturas sin cuerpo, boardId UUID. | Código externo; suites externas sin ejecución. F-05. |

## Respuestas, SQL y Angular

| DTO | PostgreSQL → NestJS | Angular | Dictamen y evidencia |
| --- | --- | --- | --- |
| User / Login | usuarios → id/name/email/photo explícitos. Login serializa accessToken, expiresIn=3600 y User. Sesiones, password_hash y demás marcas no se incluyen como campos de User. | DemoUser compatible en forma; RegisteredUser local omite photo y el login mock no expone Login. | Forma de backend conforme en registro/login. photo es null en alta y se proyecta desde foto_perfil al ingresar; validación de escritura y política para datos heredados pendientes. [AuthService](../../../src/auth/auth.service.ts) · [suite](../../../test/auth.e2e-spec.ts) |
| BoardSummary | Alias de tableros más role de membresía vigente, createdAt en ISO UTC. Inventario por fecha/id, con archivados. | BoardSummary coincide, Board por sí solo omite role. | Conforme. [board-access](../../../src/common/board-access.ts) · [suite](../../../test/boards.e2e-spec.ts#L216) |
| Member / Person | UUID de membresía separado de userId; Member incluye boardId, role, email e isCreator. Person solo id, userId y name. Orden fecha de membresía/id. | BoardMember y BoardPerson corresponden. | Conforme. Correo restringido al directorio administrativo. [MembersRepository](../../../src/members/members.repository.ts) · [suite](../../../test/members.e2e-spec.ts#L124) |
| List | listas → id, boardId, name, position, archived, wipLimit y category nullable. Orden posición/id. | BoardList omite category. | Backend conforme. Definir frontera tipada o adaptación explícita. [list-projection](../../../src/common/list-projection.ts) |
| Card | UUID de tarjeta/lista, texto, booleano y posición; TIMESTAMPTZ vía toISOString; DATE vía to_char y sufijo T00:00:00.000Z; BAJA/MEDIA/ALTA a Baja/Media/Alta. Arrays de UUID ordenados por agregaciones separadas, vacíos cuando no hay relaciones, con unicidad SQL. | Card coincide salvo selectorsVersion. Formato de vencimiento usa UTC; el input de selectores conserva fecha civil. | Proyección conforme; brecha de consumidor. [card-projection](../../../src/common/card-projection.ts) · [suite](../../../test/cards.e2e-spec.ts#L150) · [repetición con otra zona horaria](05-validation.md) |
| selectorsVersion | SHA-256 hex de JSON compacto con cardId, arrays de UUID canónicos ordenados, fecha civil/prioridad o null. Cambia cuando se retira una asignación; no depende del timestamp. | Falta en Card; se requiere preservar al abrir borrador. | Cálculo conforme en lectura local y tras cascada. If-Match pendiente en HEAD. [suite de tarjetas](../../../test/cards.e2e-spec.ts#L349) · [suite de miembros](../../../test/members.e2e-spec.ts#L381) |
| Label | etiquetas → id, boardId, name, upper(color); orden UUID. | BoardLabel coincide. | Lectura conforme en EP-11. Escrituras externas. [KanbanProjection](../../../src/common/kanban-projection.ts) |
| Item / Checklist | Item proyecta id/checklistId/description/completed. Checklist único, items por posición/id, null cuando no existe. | ChecklistItem y Checklist coinciden. | Lectura conforme. Escrituras pendientes. [card-detail-projection](../../../src/common/card-detail-projection.ts) |
| Comment | comentarios y usuarios → id/cardId/authorId/content/createdAt/authorName; nombre actual aunque el autor salga; orden fecha/id. | CardComment carece de authorName y el mock resuelve nombres localmente. | Backend conforme. Adaptación pendiente. [suite](../../../test/cards.e2e-spec.ts#L349) |
| Wip / Kanban | Kanban devuelve board, lists, cards, people, labels y wip en una instantánea. Cards sin listas archivadas/tarjetas archivadas o retiradas, orden de lista y posición/id. Wip sigue listas, incluidos vacíos, con limit/available null si ilimitado, full y activeCount coherentes. | Estado mock por lista; agrupar por listId preservando orden y listas vacías, y consumir Wip del servidor. | Backend conforme. Adaptación pendiente. [proyección](../../../src/common/kanban-projection.ts) · [suite](../../../test/boards.e2e-spec.ts#L450) |
| CardDetail | card + checklist nullable + comments, arrays presentes y proyecciones consistentes. | Estado local repartido entre cards y card-activity. | Backend conforme. Adaptar lectura agrupada como unidad. [proyección](../../../src/common/card-detail-projection.ts) |
| MoveResult | Sin proyección local para listas afectadas, tarjetas y Wip de cada lista, origen primero y destino después si es distinto. | Movimiento mock devuelve un resultado local al gesto. | Pendiente. F-03. |
| Activity | historial contiene actor_nombre nullable con CHECK para eventos nuevos; escritura local conserva snapshot. | ActivityEntry local no constituye el DTO REST; se requiere conservar actorName null legado. | EP-37 externo; falta verificar proyección, orden descendente temporal/id y nulabilidad en la rama integrada. F-05, F-07. |
| Metrics | SQL permite medir listas activas y tarjetas activas; DTO externo fuera de HEAD. | calculateBoardMetrics devuelve total y rows pero omite completed e inProgress, que el contrato exige como null. | Pendiente de verificación en la rama integrada y adaptación de consumidor. F-05, F-07. |

**Resultado.** Los DTO de entrada y las proyecciones presentes tienen correspondencia estructural en backend. Quedan brechas de interoperabilidad en identidad, categoría, revisión de selectores, autoría, respuestas agrupadas e informes. En particular, el vencimiento SQL DATE debe conservar día de calendario incluso al cruzar zonas horarias. La [validación](05-validation.md) detalla qué se ejecutó.

[Esquema](../../../../database/schema.sql) · [Modelos Angular](../../../../frontend/src/app/models/) · [Mocks Angular](../../../../frontend/src/app/mocks/)
