# Inventario funcional

69 unidades de cobertura. Acciones con el mismo propósito y flujo de datos comparten ID cuando se distingue cada control en el índice de plantillas. A = ADMIN, M = MIEMBRO, O = OBSERVADOR. «Activo» requiere acceso válido al tablero y, cuando aplica, lista y tarjeta activas. P = escritura persistente requerida, C = comunicación/consulta, L = interfaz o cálculo local, D = simulación o código sin flujo productivo. Toda escritura actual es simulada en memoria.

## Identidad

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F01 | Registro | `Auth.submit` [auth.ts:48](../../../frontend/src/app/features/auth/auth.ts#L48), `AuthMock.register` [auth.mock.ts:39](../../../frontend/src/app/mocks/auth.mock.ts#L39) | Público | name:string y email:string requeridos, trim, nombre ≤120, correo ≤254 y formato Angular; password:string no vacío | Consulta socio por correo normalizado tras huella; UUID, cuenta sin foto; success/duplicate/invalid | P |
| F02 | Ingreso | `Auth.submit` [auth.ts:48](../../../frontend/src/app/features/auth/auth.ts#L48), `AuthMock.login` [auth.mock.ts:53](../../../frontend/src/app/mocks/auth.mock.ts#L53) | Público | email/password requeridos, correo normalizado; AbortSignal local | Relee cuenta tras huella; intento último y no abortado; activa sesión, navega a boards; error genérico | C |
| F03 | Salir | `Boards.signOut` [boards.ts:126](../../../frontend/src/app/features/boards/boards.ts#L126), `Kanban.signOut` [kanban.ts:385](../../../frontend/src/app/features/kanban/kanban.ts#L385), `AuthMock.signOut` [auth.mock.ts:109](../../../frontend/src/app/mocks/auth.mock.ts#L109) | Sesión | Sin cuerpo de dominio | Invalida intentos, limpia sesión y navega con replaceUrl; conserva cuentas y datos en memoria | C |
| F04 | Guard y estado de cuenta | `requireDemoSession` [auth.guard.ts:5](../../../frontend/src/app/core/auth.guard.ts#L5), `AuthMock.user` [auth.mock.ts:37](../../../frontend/src/app/mocks/auth.mock.ts#L37) | Sesión | Identidad actual, navegación protegida | Sesión ausente redirige a login; observable derivado de ID activo | C |
| F05 | Feedback y cancelación de auth | `Auth.clearFeedback` [auth.ts:42](../../../frontend/src/app/features/auth/auth.ts#L42), `Auth.submit` [auth.ts:48](../../../frontend/src/app/features/auth/auth.ts#L48) | Público | Campo editado, formulario válido, pendiente y destrucción | Limpia errores por campo; evita duplicar submit; cancela login al destruir; registro deja aviso para ingreso posterior | L |

## Perfil

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F06 | Abrir perfil y mostrar cuenta | `Profile.open` [profile.ts:63](../../../frontend/src/app/features/profile/profile.ts#L63), `Navigation` [navigation.ts:12](../../../frontend/src/app/shared/ui/navigation/navigation.ts#L12) | Sesión | DemoUser, disparador HTMLElement | Carga name/email/photo, iniciales si aplica, prepara foco | C |
| F07 | Seleccionar y previsualizar foto | `Profile.choosePhoto` [profile.ts:74](../../../frontend/src/app/features/profile/profile.ts#L74) | Sesión | File JPEG/PNG/WebP, tamaño 1..2 097 152 bytes; MIME de navegador | FileReader Data URL, aborta lectura previa al aceptar nuevo archivo, reporta invalidación/lectura fallida; guardar bloqueado durante lectura | L |
| F08 | Guardar nombre, correo y foto | `Profile.saveProfile` [profile.ts:102](../../../frontend/src/app/features/profile/profile.ts#L102), `AuthMock.updateProfile` [auth.mock.ts:69](../../../frontend/src/app/mocks/auth.mock.ts#L69) | Sesión | Name/email obligatorios, mismas longitudes de registro; photo:string o null | Mismo UUID y huella, detecta duplicado salvo propia cuenta; trata foco del correo; preserva membresías y autorías | P |
| F09 | Abrir, cancelar y limpiar contraseña/perfil | `Profile.openPassword` [profile.ts:127](../../../frontend/src/app/features/profile/profile.ts#L127), `Profile.returnToProfile` [profile.ts:135](../../../frontend/src/app/features/profile/profile.ts#L135), `Profile.reset` [profile.ts:176](../../../frontend/src/app/features/profile/profile.ts#L176) | Sesión | Disparador y modo; no envía borradores | Restaura foco, aborta lectura o solicitud pendiente, vacía campos y mensajes | L |
| F10 | Cambiar contraseña | `Profile.savePassword` [profile.ts:143](../../../frontend/src/app/features/profile/profile.ts#L143), `AuthMock.changePassword` [auth.mock.ts:82](../../../frontend/src/app/mocks/auth.mock.ts#L82) | Sesión | Actual, nueva y confirmación no vacías, nueva=confirmación en UI; AbortSignal | Comprueba huella actual y cuenta activa tras operación; sin longitud mínima, sin invalidar sesión; foco del actual ante error | P |

## Tableros

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F11 | Inventario de tableros propios | `Boards.boards` [boards.ts:42](../../../frontend/src/app/features/boards/boards.ts#L42), `BoardsMock.boards` [boards.mock.ts:23](../../../frontend/src/app/mocks/boards.mock.ts#L23) | Sesión | Identidad actual | BoardSummary[] por membresía, con rol, creador, nombre, fecha y archivo; incluye archivados | C |
| F12 | Cambiar vista/seleccionar tablero | `Boards.selectView` [boards.ts:59](../../../frontend/src/app/features/boards/boards.ts#L59), `Boards.selectBoard` [boards.ts:65](../../../frontend/src/app/features/boards/boards.ts#L65) | Sesión | Estado activo/archivado y BoardSummary | La selección deriva por ID o primer tablero; abre Kanban solo para activo; tablero archivado se selecciona para gestión sin entrar | L |
| F13 | Abrir y cancelar diálogo | `Boards.open` [boards.ts:69](../../../frontend/src/app/features/boards/boards.ts#L69), `Dialog.close` [dialog.ts:25](../../../frontend/src/app/shared/ui/dialog/dialog.ts#L25) | Sesión para alta, A para mutación | Acción create/rename/archive/restore, tablero y disparador | Precarga nombre, exige selección gestionable, cancelar no altera datos, foco al cerrar | L |
| F14 | Crear tablero | `Boards.submit` [boards.ts:82](../../../frontend/src/app/features/boards/boards.ts#L82), `BoardsMock.create` [boards.mock.ts:111](../../../frontend/src/app/mocks/boards.mock.ts#L111) | Sesión | Nombre trim no blanco ≤120 | Genera Board UUID y membresía ADMIN propia, historial; selecciona nuevo tablero | P |
| F15 | Renombrar tablero | `Boards.submit` [boards.ts:82](../../../frontend/src/app/features/boards/boards.ts#L82), `BoardsMock.rename` [boards.mock.ts:129](../../../frontend/src/app/mocks/boards.mock.ts#L129) | A activo | ID y nombre no blanco ≤120 | Actualiza nombre, mismo nombre es éxito sin evento; falla si archivado o no gestionable | P |
| F16 | Archivar tablero | `Boards.submit` [boards.ts:82](../../../frontend/src/app/features/boards/boards.ts#L82), `BoardsMock.setArchived` [boards.mock.ts:142](../../../frontend/src/app/mocks/boards.mock.ts#L142) | A, activo | ID, true | Confirmación; conserva descendientes, revoca acceso activo; estado repetido falla | P |
| F17 | Restaurar tablero | `Boards.submit` [boards.ts:82](../../../frontend/src/app/features/boards/boards.ts#L82), `BoardsMock.setArchived` [boards.mock.ts:142](../../../frontend/src/app/mocks/boards.mock.ts#L142) | A, archivado | ID, false | Confirma, conserva estados propios de hijos; repetición falla | P |

## Kanban

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F18 | Entrar y reaccionar a pérdida de acceso | `requireActiveBoard` [active-board.guard.ts:5](../../../frontend/src/app/core/active-board.guard.ts#L5), `Kanban` [kanban.ts:43](../../../frontend/src/app/features/kanban/kanban.ts#L43), `BoardsMock.activeBoard` [boards.mock.ts:33](../../../frontend/src/app/mocks/boards.mock.ts#L33) | A/M/O activo | boardId de ruta y sesión | Carga contexto por membresía, effect devuelve a boards o login si se pierde el acceso; variante O de solo lectura | C |
| F19 | Inicialización demo | `ListsMock.initialize` [lists.mock.ts:18](../../../frontend/src/app/mocks/lists.mock.ts#L18), `CardsMock.initialize` [cards.mock.ts:67](../../../frontend/src/app/mocks/cards.mock.ts#L67) | A activo | boardId sin registros locales | En primera apertura crea tres listas demo y tarjetas demo sin eventos individuales; solo mecanismo de simulación | D |

## Miembros

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F20 | Consultar lista de gestión | `Members.open` [members.ts:54](../../../frontend/src/app/features/kanban/members/members.ts#L54), `BoardsMock.membersFor` [boards.mock.ts:41](../../../frontend/src/app/mocks/boards.mock.ts#L41), `AuthMock.registeredUserById` [auth.mock.ts:104](../../../frontend/src/app/mocks/auth.mock.ts#L104) | A activo | boardId | BoardMember[] incluye email y creador; sin permiso devuelve [] | C |
| F21 | Consultar directorio de tarjetas/filtros | `BoardsMock.peopleForCards` [boards.mock.ts:56](../../../frontend/src/app/mocks/boards.mock.ts#L56), `Kanban.assigneeNames` [kanban.ts:261](../../../frontend/src/app/features/kanban/kanban.ts#L261), `CardDialog.assigneeNames` [card-dialog.ts:129](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L129) | A/M/O activo | boardId y conjunto de membership IDs | BoardPerson[], nombre e IDs sin correo; miembros de cualquier rol resultan elegibles en el mock | C |
| F22 | Incorporar por correo | `Members.addMember` [members.ts:65](../../../frontend/src/app/features/kanban/members/members.ts#L65), `BoardsMock.addMember` [boards.mock.ts:66](../../../frontend/src/app/mocks/boards.mock.ts#L66), `AuthMock.registeredUserByEmail` [auth.mock.ts:99](../../../frontend/src/app/mocks/auth.mock.ts#L99) | A activo | Correo válido ≤254 y role enum | Membresía nueva; unknownUser, duplicate, invalidRole, forbidden; evento, limpia alta al éxito | P |
| F23 | Preparar cambio o retiro; cancelar | `Members.begin` [members.ts:84](../../../frontend/src/app/features/kanban/members/members.ts#L84), `Members.returnToList` [members.ts:114](../../../frontend/src/app/features/kanban/members/members.ts#L114) | A activo excepto creador objetivo | BoardMember y opción | Subvista, precarga rol; cancelación restaura lista/foco, sin mutación | L |
| F24 | Cambiar rol | `Members.updateRole` [members.ts:98](../../../frontend/src/app/features/kanban/members/members.ts#L98), `BoardsMock.changeMemberRole` [boards.mock.ts:81](../../../frontend/src/app/mocks/boards.mock.ts#L81) | A activo; creador protegido | boardId, userId de objetivo, nuevo rol válido | Devuelve success si rol igual para no creador, creator/notFound/forbidden/invalidRole según caso; registra cambio | P |
| F25 | Confirmar retiro | `Members.confirmRemoval` [members.ts:106](../../../frontend/src/app/features/kanban/members/members.ts#L106), `BoardsMock.removeMember` [boards.mock.ts:96](../../../frontend/src/app/mocks/boards.mock.ts#L96) | A activo; creador protegido | boardId, userId de objetivo | Emite miembro retirado; elimina su membership ID de responsables y actualiza timestamps en mock, conserva autorías; evento | P |

## Listas

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F26 | Leer listas activas/archivadas | `ListsMock.listsFor` [lists.mock.ts:30](../../../frontend/src/app/mocks/lists.mock.ts#L30), `Kanban.active` [kanban.ts:277](../../../frontend/src/app/features/kanban/kanban.ts#L277), `Kanban.archived` [kanban.ts:278](../../../frontend/src/app/features/kanban/kanban.ts#L278) | A/M/O activo, O sin archivadas | boardId | BoardList[], para Kanban separa activas/archivadas; tablero ajeno o archivado da [] | C |
| F27 | Seleccionar, abrir edición o consultar archivadas | `Kanban.open` [kanban.ts:315](../../../frontend/src/app/features/kanban/kanban.ts#L315), `Kanban.selected` [kanban.ts:280](../../../frontend/src/app/features/kanban/kanban.ts#L280) | A gestiona, A/M abre archivadas; O sin gestión | id de lista y acción; selección visual | Precarga nombre y WIP; foco, cierre y cancelación locales; botón restaurar deshabilitado a M | L |
| F28 | Crear lista | `Kanban.save` [kanban.ts:331](../../../frontend/src/app/features/kanban/kanban.ts#L331), `ListsMock.create` [lists.mock.ts:38](../../../frontend/src/app/mocks/lists.mock.ts#L38) | A activo | name trim ≤120 no blanco; wipLimit entero 1..2147483647 o null | UUID, siguiente posición max+1, selecciona; evento; sin acceso o inválido falla | P |
| F29 | Editar nombre y WIP | `Kanban.save` [kanban.ts:331](../../../frontend/src/app/features/kanban/kanban.ts#L331), `ListsMock.edit` [lists.mock.ts:56](../../../frontend/src/app/mocks/lists.mock.ts#L56) | A activo, lista no archivada | id, name y wipLimit con mismos límites; UI detecta badInput | Una edición conjunta y evento si cambia; admite WIP por debajo del conteo activo | P |
| F30 | Confirmar archivo | `Kanban.save` [kanban.ts:331](../../../frontend/src/app/features/kanban/kanban.ts#L331), `ListsMock.setArchived` [lists.mock.ts:63](../../../frontend/src/app/mocks/lists.mock.ts#L63) | A activo, lista activa | id y true | Oculta tarjetas, no elimina ni modifica hijos; foco vuelve a lista/encabezado; evento | P |
| F31 | Restaurar lista | `Kanban.restore` [kanban.ts:375](../../../frontend/src/app/features/kanban/kanban.ts#L375), `ListsMock.setArchived` [lists.mock.ts:63](../../../frontend/src/app/mocks/lists.mock.ts#L63) | A activo, lista archivada | id y false | Restituye visibilidad manteniendo orden e hijos; no recalcula WIP para autorizar; evento | P |

## Tarjetas

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F32 | Leer tarjetas del Kanban | `CardsMock.cardsFor` [cards.mock.ts:80](../../../frontend/src/app/mocks/cards.mock.ts#L80), `Kanban.cards` [kanban.ts:66](../../../frontend/src/app/features/kanban/kanban.ts#L66) | A/M/O activo y listas activas | boardId | Map por lista, excluye archivadas y retiradas, orden por posición; la UI representa también listas vacías | C |
| F33 | Abrir detalle, editar o confirmar retiro | `CardDialog.open` [card-dialog.ts:89](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L89), `CardsMock.activeCard` [cards.mock.ts:95](../../../frontend/src/app/mocks/cards.mock.ts#L95) | A/M edición, O lectura; retiro A | CardAction y disparador | Contexto board/list/card, precarga formulario; detalles consumen checklist/comentarios/labels; cerrar borra acción | C |
| F34 | Crear tarjeta | `CardDialog.submit` [card-dialog.ts:161](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L161), `CardsMock.create` [cards.mock.ts:141](../../../frontend/src/app/mocks/cards.mock.ts#L141) | A/M activos en lista activa con cupo | title obligatorio trim ≤200; description nullable, sin máximo definido | UUID, orden final, timestamps, selectores vacíos; evento; false si llena, inválida o inaccesible | P |
| F35 | Editar título y descripción | `CardDialog.submit` [card-dialog.ts:161](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L161), `CardsMock.edit` [cards.mock.ts:155](../../../frontend/src/app/mocks/cards.mock.ts#L155) | A/M, tarjeta activa | id, title requerido trim ≤200, description trim o null | Marca updatedAt y registra si difiere; no toca relaciones ni selectores | P |
| F36 | Retirar tarjeta confirmada | `CardDialog.submit` [card-dialog.ts:161](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L161), `CardsMock.remove` [cards.mock.ts:209](../../../frontend/src/app/mocks/cards.mock.ts#L209) | A, tarjeta activa | CardAction remove y confirmar | Marca removed, actualiza fecha, conserva dependencias, desaparece de vistas activas; libera cupo y genera evento | P |

## Movimiento

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F37 | Preparar traslado por diálogo | `Kanban.openMove` [kanban.ts:143](../../../frontend/src/app/features/kanban/kanban.ts#L143), `Kanban.selectMoveList` [kanban.ts:157](../../../frontend/src/app/features/kanban/kanban.ts#L157) | Control A, sin búsqueda/filtros | Card, destino, selección antes de otra tarjeta o final | Excluye tarjeta en candidatos, reinicia ancla/error al cambiar lista, suprime click tras drag; cancelar no mueve | L |
| F38 | Arrastre, desplazamiento y cancelación | `Kanban.startDrag` [kanban.ts:177](../../../frontend/src/app/features/kanban/kanban.ts#L177), `Kanban.updateDrag` [kanban.ts:185](../../../frontend/src/app/features/kanban/kanban.ts#L185), `Kanban.endDrag` [kanban.ts:207](../../../frontend/src/app/features/kanban/kanban.ts#L207) | A sin filtros, puntero primario no touch | PointerId, coordenadas, lista y tarjeta objetivo | Captura puntero, umbral 6 px, borde 26 px/desplaza 18 px, ancla por mitad de tarjeta; Escape/pérdida limpian estado | L |
| F39 | Traslado o reordenamiento confirmado | `Kanban.drop` [kanban.ts:213](../../../frontend/src/app/features/kanban/kanban.ts#L213), `Kanban.submitMove` [kanban.ts:163](../../../frontend/src/app/features/kanban/kanban.ts#L163), `CardsMock.move` [cards.mock.ts:109](../../../frontend/src/app/mocks/cards.mock.ts#L109) | A activo, origen y destino activos del mismo tablero | boardId, sourceId, cardId, destinationId, beforeId:string o null; UI bloquea con filtros | Retorna success/forbidden/unavailable/full; al mover consume WIP destino, reorden interno no; mismo lugar es no-op; guarda orden y evento | P |
| F40 | Ocupación e indicador WIP | `Kanban.allowDropIn` [kanban.ts:225](../../../frontend/src/app/features/kanban/kanban.ts#L225), `CardsMock.isFull` [cards.mock.ts:103](../../../frontend/src/app/mocks/cards.mock.ts#L103) | A/M/O lectura activa | wip nullable y conteo sin filtrar | NULL ilimitado, llena si n≥límite, cupo habilita alta y traslado. No se deriva del conteo filtrado | C |

## Selectores

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F41 | Abrir o cancelar borrador | `CardDialog.openSelectors` [card-dialog.ts:102](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L102), `CardDialog.returnToCard` [card-dialog.ts:133](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L133) | A, edición de tarjeta activa | Card y catálogo/directorio | Copia responsables, fecha, prioridad y etiquetas; cancelar descarta borrador relacional | L |
| F42 | Añadir/quitar responsables y mostrar nombres | `CardDialog.addAssignee` [card-dialog.ts:116](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L116), `CardDialog.removeAssignee` [card-dialog.ts:124](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L124), `CardDialog.assigneeNames` [card-dialog.ts:129](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L129) | A en selectores; lectura A/M/O | Membership IDs, sin repetidos | Actualiza borrador y limpia select; no persiste hasta aplicar | L |
| F43 | Elegir/quitar vencimiento y elegir prioridad | `CardDialog.openSelectors` [card-dialog.ts:102](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L102), `CardDialog.applySelectors` [card-dialog.ts:139](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L139) | A en selectores | dueDate YYYY-MM-DD o vacío; Baja/Media/Alta/null | Borrador; la plantilla solo elige una de tres prioridades y carece de acción para quitarla; quita fecha con botón | L |
| F44 | Aplicar conjunto de selectores | `CardDialog.applySelectors` [card-dialog.ts:139](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L139), `CardsMock.updateSelectors` [cards.mock.ts:165](../../../frontend/src/app/mocks/cards.mock.ts#L165) | A, tarjeta activa | assigneeIds requerido, labelIds opcional, dueDate string y priority nullable | Valida duplicados, pertenencia, fecha real cuatro dígitos sin año 0000, enum; almacena medianoche UTC; cambia conjunto y evento único; no-op si equivalente | P |

## Etiquetas

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F45 | Consultar catálogo y resolver etiquetas | `LabelsMock.labelsFor` [labels.mock.ts:15](../../../frontend/src/app/mocks/labels.mock.ts#L15), `Kanban.labelsFor` [kanban.ts:257](../../../frontend/src/app/features/kanban/kanban.ts#L257) | A/M/O activo | boardId, ids de etiquetas | Catálogo BoardLabel[], resuelve nombres y colores para tarjetas; ids ajenos/inexistentes no aparecen | C |
| F46 | Asociar/desasociar en borrador | `CardLabels.associate` [labels.ts:32](../../../frontend/src/app/features/kanban/cards/labels/labels.ts#L32), `CardLabels.dissociate` [labels.ts:40](../../../frontend/src/app/features/kanban/cards/labels/labels.ts#L40) | A en selector | id existente de catálogo, no repetido | Escribe selected[] en memoria, limpia select y restaura foco al quitar; persistencia en aplicar | L |
| F47 | Abrir catálogo, editar borrador y cancelar | `CardLabels.openCatalog` [labels.ts:44](../../../frontend/src/app/features/kanban/cards/labels/labels.ts#L44), `CardLabels.resetDraft` [labels.ts:49](../../../frontend/src/app/features/kanban/cards/labels/labels.ts#L49), `CardLabels.edit` [labels.ts:57](../../../frontend/src/app/features/kanban/cards/labels/labels.ts#L57) | A en selector | BoardLabel opcional, estado edición o confirmación | Color por defecto #8ca9f8; al editar carga minúsculas; limpia campos y mensajes | L |
| F48 | Crear etiqueta | `CardLabels.save` [labels.ts:63](../../../frontend/src/app/features/kanban/cards/labels/labels.ts#L63), `LabelsMock.create` [labels.mock.ts:20](../../../frontend/src/app/mocks/labels.mock.ts#L20) | A activo | Nombre trim ≤80 no blanco, color hex #RRGGBB | UUID asociado al tablero, normaliza hex a mayúsculas, evento y feedback; persiste al guardar catálogo independientemente de aplicar selectores | P |
| F49 | Editar etiqueta | `CardLabels.save` [labels.ts:63](../../../frontend/src/app/features/kanban/cards/labels/labels.ts#L63), `LabelsMock.edit` [labels.mock.ts:30](../../../frontend/src/app/mocks/labels.mock.ts#L30) | A activo | id, nombre y color válidos | Actualiza catálogo y evento si cambia, éxito sin evento si igual | P |
| F50 | Confirmar eliminación del catálogo | `CardLabels.confirmDeletion` [labels.ts:84](../../../frontend/src/app/features/kanban/cards/labels/labels.ts#L84), `LabelsMock.remove` [labels.mock.ts:41](../../../frontend/src/app/mocks/labels.mock.ts#L41) | A activo | id de etiqueta y confirmación | Elimina vínculos vía removed$ en tarjetas y en borrador actual, cambia updatedAt en mock y registra evento | P |

## Checklist

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F51 | Leer checklist y progreso | `CardActivity.checklist` [activity.ts:22](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L22), `CardActivityMock.checklist` [card-activity.mock.ts:23](../../../frontend/src/app/mocks/card-activity.mock.ts#L23) | A/M/O, tarjeta activa | CardContext | Checklist o undefined, cuenta completados localmente, elementos ordenados por array | C |
| F52 | Preparar/cancelar edición o eliminación | `CardActivity.startRename` [activity.ts:38](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L38), `CardActivity.discardRename` [activity.ts:44](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L44), `CardActivity.startEdit` [activity.ts:65](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L65), `CardActivity.discardItem` [activity.ts:71](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L71) | A activo | ChecklistItem opcional, acción | Carga borrador, cancela sin escribir, estados deleting/renaming/editing y feedback | L |
| F53 | Crear y renombrar checklist | `CardActivity.saveChecklist` [activity.ts:50](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L50), `CardActivityMock.createChecklist` [card-activity.mock.ts:35](../../../frontend/src/app/mocks/card-activity.mock.ts#L35), `CardActivityMock.renameChecklist` [card-activity.mock.ts:42](../../../frontend/src/app/mocks/card-activity.mock.ts#L42) | A, tarjeta activa | Nombre trim no blanco ≤120 | Máximo uno por tarjeta; alta items []; renombrar conserva items; éxito/no-op para mismo nombre; registra cambios | P |
| F54 | Eliminar checklist confirmado | `CardActivity.confirmRemoval` [activity.ts:99](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L99), `CardActivityMock.removeChecklist` [card-activity.mock.ts:51](../../../frontend/src/app/mocks/card-activity.mock.ts#L51) | A, tarjeta activa | Contexto y confirmación | Elimina conjunto e ítems, reinicia formularios/estados; evento | P |
| F55 | Añadir/editar ítem | `CardActivity.saveItem` [activity.ts:77](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L77), `CardActivityMock.addItem` [card-activity.mock.ts:62](../../../frontend/src/app/mocks/card-activity.mock.ts#L62), `CardActivityMock.editItem` [card-activity.mock.ts:74](../../../frontend/src/app/mocks/card-activity.mock.ts#L74) | A, tarjeta activa | Descripción trim no vacía sin máximo; id para editar | Alta UUID e incompleto al final, edición conserva estado, actualiza progreso y evento | P |
| F56 | Marcar/desmarcar ítem | `CardActivity.toggle` [activity.ts:92](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L92), `CardActivityMock.setCompleted` [card-activity.mock.ts:80](../../../frontend/src/app/mocks/card-activity.mock.ts#L80) | A/M, tarjeta activa | Item ID y booleano desde checked | Recalcula progreso; vuelve al checked previo si falla; no-op si mismo valor | P |
| F57 | Quitar ítem confirmado | `CardActivity.confirmRemoval` [activity.ts:99](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L99), `CardActivityMock.removeItem` [card-activity.mock.ts:86](../../../frontend/src/app/mocks/card-activity.mock.ts#L86) | A, tarjeta activa | Item ID y confirmación | Elimina ítem recalculando progreso, resetea estados y registra evento | P |

## Comentarios

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F58 | Consultar comentarios y autor | `CardActivity.displayTime` [activity.ts:131](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L131), `CardActivityMock.commentsFor` [card-activity.mock.ts:27](../../../frontend/src/app/mocks/card-activity.mock.ts#L27), `CardActivityMock.authorName` [card-activity.mock.ts:31](../../../frontend/src/app/mocks/card-activity.mock.ts#L31) | A/M/O, tarjeta activa | Contexto y authorId | Array de publicación; muestra nombre actual o Usuario, tiempo localizado; permite autor que dejó tablero | C |
| F59 | Publicar comentario | `CardActivity.publish` [activity.ts:114](../../../frontend/src/app/features/kanban/cards/activity/activity.ts#L114), `CardActivityMock.publish` [card-activity.mock.ts:91](../../../frontend/src/app/mocks/card-activity.mock.ts#L91) | A/M, tarjeta activa | Contenido trim no vacío sin máximo | UUID, actor autenticado y fecha; evento, reseteo y mensaje; false ante falta de acceso | P |

## Búsqueda

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F60 | Buscar en título y descripción | `Kanban.setQuery` [kanban.ts:112](../../../frontend/src/app/features/kanban/kanban.ts#L112), `filterCards` [card-search.ts:26](../../../frontend/src/app/features/kanban/card-search.ts#L26) | A/M/O activo | query string sin máximo explícito | trim, compacta espacios, minúsculas es; no elimina diacríticos, cuenta coincidencias y mantiene columnas | L |
| F61 | Filtrar por responsable, etiqueta, prioridad, vencimiento | `Kanban.toggleFilter` [kanban.ts:116](../../../frontend/src/app/features/kanban/kanban.ts#L116), `filterCards` [card-search.ts:26](../../../frontend/src/app/features/kanban/card-search.ts#L26) | A/M/O activo | Arrays de IDs, prioridades y estados none/overdue/today/upcoming | OR intracategoría, AND entre categorías; hoy local del navegador, fechas ISO comparadas por día; oculta acciones de movimiento | L |
| F62 | Limpiar y reconciliar criterios | `Kanban.clearFilter` [kanban.ts:122](../../../frontend/src/app/features/kanban/kanban.ts#L122), `Kanban.clearCriteria` [kanban.ts:126](../../../frontend/src/app/features/kanban/kanban.ts#L126), `Kanban.criteria` [kanban.ts:76](../../../frontend/src/app/features/kanban/kanban.ts#L76) | A/M/O activo | Grupo/criterios y contexto | Limpia grupo o todo, reset al cambiar tablero y elimina IDs de etiquetas y responsables que desaparecieron | L |

## Informes

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F63 | Leer historial de tablero | `BoardHistory.open` [board-history.ts:47](../../../frontend/src/app/features/kanban/board-history.ts#L47), `BoardsMock.historyFor` [boards.mock.ts:37](../../../frontend/src/app/mocks/boards.mock.ts#L37), `HistoryMock.entries` [history.mock.ts:31](../../../frontend/src/app/mocks/history.mock.ts#L31) | A activo | boardId | ActivityEntry[] reciente primero, actor almacenado al registrar, detalle, instante e ID de tarjeta opcional; diálogo vacío si sin eventos | C |
| F64 | Registrar eventos de dominio | `HistoryMock.record` [history.mock.ts:20](../../../frontend/src/app/mocks/history.mock.ts#L20) | Interno, necesita usuario | boardId, action, detail, cardId:string o null | UUID, actorId/actorName de sesión, timestamp e inserción al frente; sin modificación desde UI | P |
| F65 | Consultar métricas generales y por lista | `BoardMetrics.open` [board-metrics.ts:65](../../../frontend/src/app/features/kanban/board-metrics.ts#L65), `BoardMetricsMock.forBoard` [board-metrics.mock.ts:13](../../../frontend/src/app/mocks/board-metrics.mock.ts#L13), `calculateBoardMetrics` [board-metrics.ts:4](../../../frontend/src/app/models/board-metrics.ts#L4) | A activo | Colección completa de listas y tarjetas | total, filas {id,name,count,relative}; relative contra máximo de lista; no cuenta archivadas ni retiradas; Completadas/En curso sin datos | C |

## Interfaz

| ID | Acción | Código y líneas | Roles/estado | Entradas y límites | Salida, efectos y errores | Clase |
| --- | --- | --- | --- | --- | --- | --- |
| F66 | Menú, enlaces, diálogo nativo y foco | `Navigation` [navigation.ts:12](../../../frontend/src/app/shared/ui/navigation/navigation.ts#L12), `Dialog.open` [dialog.ts:16](../../../frontend/src/app/shared/ui/dialog/dialog.ts#L16), `Dialog.close` [dialog.ts:25](../../../frontend/src/app/shared/ui/dialog/dialog.ts#L25), `Dialog.restoreFocus` [dialog.ts:29](../../../frontend/src/app/shared/ui/dialog/dialog.ts#L29) | Según pantalla; transversal | Inputs de sesión/apariencia y disparador | Eventos de perfil y salir, enlaces RouterLink, modal showModal sin reapertura, foco al cerrar si conectado y señal closed | L |
| F67 | Catálogo de diseño y ejemplos | `DesignSystem` [design-system.ts:11](../../../frontend/src/app/features/design-system/design-system.ts#L11) | Público | Controles del catálogo y ejemplos de diálogo | Notices y acciones visuales sin cambiar cuenta ni eliminar recursos reales | D |
| F68 | Raíz, ruta desconocida y Home | `App` [app.ts:10](../../../frontend/src/app/app.ts#L10), `routes` [app.routes.ts:7](../../../frontend/src/app/app.routes.ts#L7), `Home` [home.ts:8](../../../frontend/src/app/features/home/home.ts#L8) | Público | URL | Raíz y wildcard redirigen a login; Home existe pero router no lo registra; sin flujo operativo | D |
| F69 | Cargar estilos y formatos derivados | `formatCardDueDate` [card.ts:35](../../../frontend/src/app/models/card.ts#L35), `BoardHistory.formatDate` [board-history.ts:43](../../../frontend/src/app/features/kanban/board-history.ts#L43) | Según recurso | Instantes y metadatos ya cargados | Formatea vencimiento UTC, instante de historial con DateTimeFormat es local; roles, iniciales y estados visuales son proyecciones locales | L |

## Índice de eventos de plantillas

Cada binding explícito se vincula a su ID o intervalo; se incluyen cancelaciones, controles de borrador y confirmaciones. Un submit implícito por botón se cubre por el formulario que lo recibe. Los enlaces RouterLink y rutas sin handler se registran después de la tabla.

| Evidencia | Evento | Handler | IDs F |
| --- | --- | --- | --- |
| [auth.html:5](../../../frontend/src/app/features/auth/auth.html#L5) | ngSubmit | `submit(authForm)` | 01,02 |
| [auth.html:14](../../../frontend/src/app/features/auth/auth.html#L14) | input | `clearFeedback('email')` | 05 |
| [auth.html:27](../../../frontend/src/app/features/auth/auth.html#L27) | input | `clearFeedback('name')` | 05 |
| [auth.html:41](../../../frontend/src/app/features/auth/auth.html#L41) | input | `clearFeedback('password')` | 05 |
| [boards.html:5](../../../frontend/src/app/features/boards/boards.html#L5) | profileRequested | `profile.open($event)` | 06 |
| [boards.html:8](../../../frontend/src/app/features/boards/boards.html#L8) | signOutRequested | `signOut()` | 03 |
| [boards.html:17](../../../frontend/src/app/features/boards/boards.html#L17) | click | `selectView(false)` | 12 |
| [boards.html:18](../../../frontend/src/app/features/boards/boards.html#L18) | click | `selectView(true)` | 12 |
| [boards.html:24](../../../frontend/src/app/features/boards/boards.html#L24) | click | `open('restore', restoreTrigger)` | 13,17 |
| [boards.html:27](../../../frontend/src/app/features/boards/boards.html#L27) | click | `open('create', createTrigger)` | 13,14 |
| [boards.html:29](../../../frontend/src/app/features/boards/boards.html#L29) | click | `open('rename', editTrigger)` | 13,15 |
| [boards.html:31](../../../frontend/src/app/features/boards/boards.html#L31) | click | `open('archive', archiveTrigger)` | 13,16 |
| [boards.html:43](../../../frontend/src/app/features/boards/boards.html#L43) | click | `selectBoard(board)` | 12 |
| [boards.html:60](../../../frontend/src/app/features/boards/boards.html#L60) | ngSubmit | `submit()` | 14–17 |
| [boards.html:93](../../../frontend/src/app/features/boards/boards.html#L93) | click | `boardDialog.close()` | 13,66 |
| [design-system.html:3](../../../frontend/src/app/features/design-system/design-system.html#L3) | profileRequested | `accountNotice.set('Perfil de demostración')` | 67 |
| [design-system.html:4](../../../frontend/src/app/features/design-system/design-system.html#L4) | signOutRequested | `accountNotice.set('Sesión de demostración')` | 67 |
| [design-system.html:10](../../../frontend/src/app/features/design-system/design-system.html#L10) | change | `showAccount.set(!showAccount())` | 67 |
| [design-system.html:31](../../../frontend/src/app/features/design-system/design-system.html#L31) | click | `example.open(trigger)` | 67 |
| [design-system.html:32](../../../frontend/src/app/features/design-system/design-system.html#L32) | click | `example.open()` | 67 |
| [design-system.html:33](../../../frontend/src/app/features/design-system/design-system.html#L33) | click | `deleteExample.open()` | 67 |
| [design-system.html:124](../../../frontend/src/app/features/design-system/design-system.html#L124) | click | `example.close()` | 67 |
| [design-system.html:125](../../../frontend/src/app/features/design-system/design-system.html#L125) | click | `example.close()` | 67 |
| [design-system.html:133](../../../frontend/src/app/features/design-system/design-system.html#L133) | click | `deleteExample.close()` | 67 |
| [design-system.html:134](../../../frontend/src/app/features/design-system/design-system.html#L134) | click | `deleteExample.close()` | 67 |
| [activity.html:7](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L7) | click | `startRename()` | 52 |
| [activity.html:8](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L8) | click | `deleting.set({})` | 52 |
| [activity.html:19](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L19) | change | `toggle(item, completion)` | 56 |
| [activity.html:24](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L24) | click | `startEdit(item)` | 52 |
| [activity.html:26](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L26) | click | `deleting.set({ item: item })` | 52 |
| [activity.html:40](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L40) | click | `confirmRemoval()` | 54,57 |
| [activity.html:41](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L41) | click | `deleting.set(null)` | 52 |
| [activity.html:46](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L46) | submit | `saveChecklist($event)` | 53 |
| [activity.html:54](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L54) | click | `discardRename()` | 52 |
| [activity.html:60](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L60) | submit | `saveItem($event)` | 55 |
| [activity.html:68](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L68) | click | `discardItem()` | 52 |
| [activity.html:90](../../../frontend/src/app/features/kanban/cards/activity/activity.html#L90) | submit | `publish($event)` | 59 |
| [card-dialog.html:1](../../../frontend/src/app/features/kanban/cards/card-dialog.html#L1) | closed | `action.set(null)` | 33,66 |
| [card-dialog.html:7](../../../frontend/src/app/features/kanban/cards/card-dialog.html#L7) | change | `addAssignee(assigneeInput)` | 42 |
| [card-dialog.html:18](../../../frontend/src/app/features/kanban/cards/card-dialog.html#L18) | click | `removeAssignee(person.id)` | 42 |
| [card-dialog.html:32](../../../frontend/src/app/features/kanban/cards/card-dialog.html#L32) | click | `dueDate.setValue(''); dueInput.focus()` | 43 |
| [card-dialog.html:40](../../../frontend/src/app/features/kanban/cards/card-dialog.html#L40) | click | `priority.set(option)` | 43 |
| [card-dialog.html:45](../../../frontend/src/app/features/kanban/cards/card-dialog.html#L45) | click | `applySelectors(dueInput)` | 44 |
| [card-dialog.html:46](../../../frontend/src/app/features/kanban/cards/card-dialog.html#L46) | click | `returnToCard()` | 41 |
| [card-dialog.html:51](../../../frontend/src/app/features/kanban/cards/card-dialog.html#L51) | ngSubmit | `submit()` | 34–36 |
| [card-dialog.html:89](../../../frontend/src/app/features/kanban/cards/card-dialog.html#L89) | click | `openSelectors()` | 41 |
| [card-dialog.html:100](../../../frontend/src/app/features/kanban/cards/card-dialog.html#L100) | click | `modal.close()` | 33,66 |
| [labels.html:3](../../../frontend/src/app/features/kanban/cards/labels/labels.html#L3) | change | `associate(select)` | 46 |
| [labels.html:14](../../../frontend/src/app/features/kanban/cards/labels/labels.html#L14) | click | `dissociate(label.id); select.focus()` | 46 |
| [labels.html:25](../../../frontend/src/app/features/kanban/cards/labels/labels.html#L25) | click | `openCatalog()` | 47 |
| [labels.html:30](../../../frontend/src/app/features/kanban/cards/labels/labels.html#L30) | click | `resetDraft(); managing.set(false)` | 47 |
| [labels.html:35](../../../frontend/src/app/features/kanban/cards/labels/labels.html#L35) | click | `confirmDeletion()` | 50 |
| [labels.html:36](../../../frontend/src/app/features/kanban/cards/labels/labels.html#L36) | click | `resetDraft()` | 47 |
| [labels.html:39](../../../frontend/src/app/features/kanban/cards/labels/labels.html#L39) | submit | `$event.preventDefault(); save()` | 48,49 |
| [labels.html:58](../../../frontend/src/app/features/kanban/cards/labels/labels.html#L58) | click | `resetDraft()` | 47 |
| [labels.html:67](../../../frontend/src/app/features/kanban/cards/labels/labels.html#L67) | click | `edit(label)` | 47 |
| [labels.html:69](../../../frontend/src/app/features/kanban/cards/labels/labels.html#L69) | click | `resetDraft(); deleting.set(label)` | 47 |
| [kanban.html:4](../../../frontend/src/app/features/kanban/kanban.html#L4) | profileRequested | `profile.open($event)` | 06 |
| [kanban.html:4](../../../frontend/src/app/features/kanban/kanban.html#L4) | signOutRequested | `signOut()` | 03 |
| [kanban.html:9](../../../frontend/src/app/features/kanban/kanban.html#L9) | completed | `notice.set($event)` | 27 |
| [kanban.html:10](../../../frontend/src/app/features/kanban/kanban.html#L10) | closed | `moving.set(null)` | 37 |
| [kanban.html:12](../../../frontend/src/app/features/kanban/kanban.html#L12) | submit | `$event.preventDefault(); submitMove()` | 39 |
| [kanban.html:16](../../../frontend/src/app/features/kanban/kanban.html#L16) | change | `selectMoveList(destination.value)` | 37 |
| [kanban.html:22](../../../frontend/src/app/features/kanban/kanban.html#L22) | change | `moveBefore.set(position.value)` | 37 |
| [kanban.html:31](../../../frontend/src/app/features/kanban/kanban.html#L31) | click | `moveDialog.close()` | 37 |
| [kanban.html:47](../../../frontend/src/app/features/kanban/kanban.html#L47) | click | `members.open(membersTrigger)` | 20 |
| [kanban.html:51](../../../frontend/src/app/features/kanban/kanban.html#L51) | click | `history.open(historyTrigger)` | 63 |
| [kanban.html:56](../../../frontend/src/app/features/kanban/kanban.html#L56) | click | `metrics.open(metricsTrigger)` | 65 |
| [kanban.html:63](../../../frontend/src/app/features/kanban/kanban.html#L63) | input | `setQuery(query.value)` | 60,62 |
| [kanban.html:65](../../../frontend/src/app/features/kanban/kanban.html#L65) | click | `setQuery(''); query.focus()` | 60,62 |
| [kanban.html:78](../../../frontend/src/app/features/kanban/kanban.html#L78) | change | `toggleFilter(group.key, option.id)` | 61 |
| [kanban.html:81](../../../frontend/src/app/features/kanban/kanban.html#L81) | click | `clearFilter(group.key); filterSummary.focus()` | 62 |
| [kanban.html:104](../../../frontend/src/app/features/kanban/kanban.html#L104) | click | `clearCriteria(); query.focus()` | 62 |
| [kanban.html:111](../../../frontend/src/app/features/kanban/kanban.html#L111) | click | `open('edit', editTrigger)` | 27,29 |
| [kanban.html:113](../../../frontend/src/app/features/kanban/kanban.html#L113) | click | `open('archived', archivedTrigger)` | 27 |
| [kanban.html:132](../../../frontend/src/app/features/kanban/kanban.html#L132) | click | `selection.set(list.id)` | 27 |
| [kanban.html:146](../../../frontend/src/app/features/kanban/kanban.html#L146) | click | `open('archive', archiveTrigger, list)` | 27,30 |
| [kanban.html:155](../../../frontend/src/app/features/kanban/kanban.html#L155) | click | `cardDialog.open({ kind: canEditCards() ? 'edit' : 'view', listId: list.id, card: card }, openCard)` | 33,35 |
| [kanban.html:161](../../../frontend/src/app/features/kanban/kanban.html#L161) | click | `openMove($event, card, moveTrigger)` | 37 |
| [kanban.html:162](../../../frontend/src/app/features/kanban/kanban.html#L162) | pointerdown | `startDrag($event, card, moveTrigger)` | 38 |
| [kanban.html:162](../../../frontend/src/app/features/kanban/kanban.html#L162) | pointermove | `updateDrag($event)` | 38 |
| [kanban.html:163](../../../frontend/src/app/features/kanban/kanban.html#L163) | pointerup | `drop($event)` | 39 |
| [kanban.html:163](../../../frontend/src/app/features/kanban/kanban.html#L163) | lostpointercapture | `endDrag()` | 38 |
| [kanban.html:166](../../../frontend/src/app/features/kanban/kanban.html#L166) | click | `cardDialog.open({ kind: 'remove', listId: list.id, card: card }, removeCard)` | 33,36 |
| [kanban.html:195](../../../frontend/src/app/features/kanban/kanban.html#L195) | click | `cardDialog.open({ kind: 'create', listId: list.id }, addCard)` | 33,34 |
| [kanban.html:208](../../../frontend/src/app/features/kanban/kanban.html#L208) | click | `open('create', addTrigger)` | 27,28 |
| [kanban.html:219](../../../frontend/src/app/features/kanban/kanban.html#L219) | click | `listDialog.close()` | 27 |
| [kanban.html:225](../../../frontend/src/app/features/kanban/kanban.html#L225) | click | `restore(list)` | 31 |
| [kanban.html:233](../../../frontend/src/app/features/kanban/kanban.html#L233) | ngSubmit | `save()` | 28–30 |
| [kanban.html:272](../../../frontend/src/app/features/kanban/kanban.html#L272) | click | `listDialog.close()` | 27 |
| [members.html:6](../../../frontend/src/app/features/kanban/members/members.html#L6) | ngSubmit | `addMember()` | 22 |
| [members.html:38](../../../frontend/src/app/features/kanban/members/members.html#L38) | click | `begin('role', member)` | 23 |
| [members.html:40](../../../frontend/src/app/features/kanban/members/members.html#L40) | click | `begin('remove', member)` | 23 |
| [members.html:47](../../../frontend/src/app/features/kanban/members/members.html#L47) | click | `membersDialog.close()` | 20,66 |
| [members.html:52](../../../frontend/src/app/features/kanban/members/members.html#L52) | submit | `$event.preventDefault(); updateRole()` | 24 |
| [members.html:63](../../../frontend/src/app/features/kanban/members/members.html#L63) | click | `returnToList()` | 23 |
| [members.html:72](../../../frontend/src/app/features/kanban/members/members.html#L72) | click | `confirmRemoval()` | 25 |
| [members.html:73](../../../frontend/src/app/features/kanban/members/members.html#L73) | click | `returnToList()` | 23 |
| [profile.html:5](../../../frontend/src/app/features/profile/profile.html#L5) | closed | `reset()` | 09 |
| [profile.html:7](../../../frontend/src/app/features/profile/profile.html#L7) | ngSubmit | `saveProfile(profileForm)` | 08 |
| [profile.html:12](../../../frontend/src/app/features/profile/profile.html#L12) | change | `choosePhoto(photoInput)` | 07 |
| [profile.html:13](../../../frontend/src/app/features/profile/profile.html#L13) | click | `photoInput.click()` | 07 |
| [profile.html:36](../../../frontend/src/app/features/profile/profile.html#L36) | input | `duplicateEmail.set(false)` | 08 |
| [profile.html:48](../../../frontend/src/app/features/profile/profile.html#L48) | click | `profileDialog.close()` | 09 |
| [profile.html:53](../../../frontend/src/app/features/profile/profile.html#L53) | click | `openPassword()` | 09 |
| [profile.html:64](../../../frontend/src/app/features/profile/profile.html#L64) | ngSubmit | `savePassword(passwordElement)` | 10 |
| [profile.html:71](../../../frontend/src/app/features/profile/profile.html#L71) | input | `error.set('')` | 09 |
| [profile.html:113](../../../frontend/src/app/features/profile/profile.html#L113) | click | `returnToProfile()` | 09 |
| [dialog.html:1](../../../frontend/src/app/shared/ui/dialog/dialog.html#L1) | close | `restoreFocus()` | 66 |
| [navigation.html:21](../../../frontend/src/app/shared/ui/navigation/navigation.html#L21) | click | `profileRequested.emit(mobileProfile)` | 66 |
| [navigation.html:25](../../../frontend/src/app/shared/ui/navigation/navigation.html#L25) | click | `profileRequested.emit(desktopProfile)` | 66 |
| [navigation.html:27](../../../frontend/src/app/shared/ui/navigation/navigation.html#L27) | click | `signOutRequested.emit()` | 66 |

Los diálogos con plantilla inline de historial y métricas cierran por botón y se documentan en F63/F65/F66. El manejador global Escape de Kanban enlaza a F38. Los enlaces iniciar/registrar, navegación a tablero activo, marca e inventario se cubren en F04/F12/F18/F66/F68. Layout, CSS, recursos de marca, tipografía y catálogo muestran estado de interfaz y no requieren un recurso de servidor. [Rutas](../../../frontend/src/app/app.routes.ts) · [Menú](../../../frontend/src/app/shared/ui/navigation/navigation.html) · [Inicio y selección](../../../frontend/src/app/features/boards/boards.html) · [Escape](../../../frontend/src/app/features/kanban/kanban.ts#L39)

## Métodos públicos y proyecciones de los mocks

| Símbolo | IDs o exclusión justificada |
| --- | --- |
| `AuthMock.user` [auth.mock.ts:37](../../../frontend/src/app/mocks/auth.mock.ts#L37) | F04 |
| `AuthMock.register` [auth.mock.ts:39](../../../frontend/src/app/mocks/auth.mock.ts#L39) | F01 |
| `AuthMock.login` [auth.mock.ts:53](../../../frontend/src/app/mocks/auth.mock.ts#L53) | F02 |
| `AuthMock.updateProfile` [auth.mock.ts:69](../../../frontend/src/app/mocks/auth.mock.ts#L69) | F08 |
| `AuthMock.changePassword` [auth.mock.ts:82](../../../frontend/src/app/mocks/auth.mock.ts#L82) | F10 |
| `AuthMock.registeredUserByEmail` [auth.mock.ts:99](../../../frontend/src/app/mocks/auth.mock.ts#L99) | F22 |
| `AuthMock.registeredUserById` [auth.mock.ts:104](../../../frontend/src/app/mocks/auth.mock.ts#L104) | F20 |
| `AuthMock.signOut` [auth.mock.ts:109](../../../frontend/src/app/mocks/auth.mock.ts#L109) | F03 |
| `BoardMetricsMock.forBoard` [board-metrics.mock.ts:13](../../../frontend/src/app/mocks/board-metrics.mock.ts#L13) | F65 |
| `BoardsMock.memberRemoved$` [boards.mock.ts:21](../../../frontend/src/app/mocks/boards.mock.ts#L21) | F25. Señal interna de invalidación. |
| `BoardsMock.boards` [boards.mock.ts:23](../../../frontend/src/app/mocks/boards.mock.ts#L23) | F11 |
| `BoardsMock.activeBoard` [boards.mock.ts:33](../../../frontend/src/app/mocks/boards.mock.ts#L33) | F18 |
| `BoardsMock.historyFor` [boards.mock.ts:37](../../../frontend/src/app/mocks/boards.mock.ts#L37) | F63 |
| `BoardsMock.membersFor` [boards.mock.ts:41](../../../frontend/src/app/mocks/boards.mock.ts#L41) | F20 |
| `BoardsMock.peopleForCards` [boards.mock.ts:56](../../../frontend/src/app/mocks/boards.mock.ts#L56) | F21 |
| `BoardsMock.addMember` [boards.mock.ts:66](../../../frontend/src/app/mocks/boards.mock.ts#L66) | F22 |
| `BoardsMock.changeMemberRole` [boards.mock.ts:81](../../../frontend/src/app/mocks/boards.mock.ts#L81) | F24 |
| `BoardsMock.removeMember` [boards.mock.ts:96](../../../frontend/src/app/mocks/boards.mock.ts#L96) | F25 |
| `BoardsMock.create` [boards.mock.ts:111](../../../frontend/src/app/mocks/boards.mock.ts#L111) | F14 |
| `BoardsMock.rename` [boards.mock.ts:129](../../../frontend/src/app/mocks/boards.mock.ts#L129) | F15 |
| `BoardsMock.setArchived` [boards.mock.ts:142](../../../frontend/src/app/mocks/boards.mock.ts#L142) | F16, F17 |
| `CardActivityMock.checklist` [card-activity.mock.ts:23](../../../frontend/src/app/mocks/card-activity.mock.ts#L23) | F51 |
| `CardActivityMock.commentsFor` [card-activity.mock.ts:27](../../../frontend/src/app/mocks/card-activity.mock.ts#L27) | F58 |
| `CardActivityMock.authorName` [card-activity.mock.ts:31](../../../frontend/src/app/mocks/card-activity.mock.ts#L31) | F58 |
| `CardActivityMock.createChecklist` [card-activity.mock.ts:35](../../../frontend/src/app/mocks/card-activity.mock.ts#L35) | F53 |
| `CardActivityMock.renameChecklist` [card-activity.mock.ts:42](../../../frontend/src/app/mocks/card-activity.mock.ts#L42) | F53 |
| `CardActivityMock.removeChecklist` [card-activity.mock.ts:51](../../../frontend/src/app/mocks/card-activity.mock.ts#L51) | F54 |
| `CardActivityMock.addItem` [card-activity.mock.ts:62](../../../frontend/src/app/mocks/card-activity.mock.ts#L62) | F55 |
| `CardActivityMock.editItem` [card-activity.mock.ts:74](../../../frontend/src/app/mocks/card-activity.mock.ts#L74) | F55 |
| `CardActivityMock.setCompleted` [card-activity.mock.ts:80](../../../frontend/src/app/mocks/card-activity.mock.ts#L80) | F56 |
| `CardActivityMock.removeItem` [card-activity.mock.ts:86](../../../frontend/src/app/mocks/card-activity.mock.ts#L86) | F57 |
| `CardActivityMock.publish` [card-activity.mock.ts:91](../../../frontend/src/app/mocks/card-activity.mock.ts#L91) | F59 |
| `CardsMock.constructor` [cards.mock.ts:37](../../../frontend/src/app/mocks/cards.mock.ts#L37) | F25, F50. Suscribe cascadas locales. |
| `CardsMock.initialize` [cards.mock.ts:67](../../../frontend/src/app/mocks/cards.mock.ts#L67) | F19 |
| `CardsMock.cardsFor` [cards.mock.ts:80](../../../frontend/src/app/mocks/cards.mock.ts#L80) | F32 |
| `CardsMock.activeCard` [cards.mock.ts:95](../../../frontend/src/app/mocks/cards.mock.ts#L95) | F33 |
| `CardsMock.isFull` [cards.mock.ts:103](../../../frontend/src/app/mocks/cards.mock.ts#L103) | F40 |
| `CardsMock.move` [cards.mock.ts:109](../../../frontend/src/app/mocks/cards.mock.ts#L109) | F39 |
| `CardsMock.create` [cards.mock.ts:141](../../../frontend/src/app/mocks/cards.mock.ts#L141) | F34 |
| `CardsMock.edit` [cards.mock.ts:155](../../../frontend/src/app/mocks/cards.mock.ts#L155) | F35 |
| `CardsMock.updateSelectors` [cards.mock.ts:165](../../../frontend/src/app/mocks/cards.mock.ts#L165) | F44 |
| `CardsMock.remove` [cards.mock.ts:209](../../../frontend/src/app/mocks/cards.mock.ts#L209) | F36 |
| `HistoryMock.record` [history.mock.ts:20](../../../frontend/src/app/mocks/history.mock.ts#L20) | F64 |
| `HistoryMock.entries` [history.mock.ts:31](../../../frontend/src/app/mocks/history.mock.ts#L31) | F63 |
| `LabelsMock.removed$` [labels.mock.ts:13](../../../frontend/src/app/mocks/labels.mock.ts#L13) | F50. Señal interna de invalidación. |
| `LabelsMock.labelsFor` [labels.mock.ts:15](../../../frontend/src/app/mocks/labels.mock.ts#L15) | F45 |
| `LabelsMock.create` [labels.mock.ts:20](../../../frontend/src/app/mocks/labels.mock.ts#L20) | F48 |
| `LabelsMock.edit` [labels.mock.ts:30](../../../frontend/src/app/mocks/labels.mock.ts#L30) | F49 |
| `LabelsMock.remove` [labels.mock.ts:41](../../../frontend/src/app/mocks/labels.mock.ts#L41) | F50 |
| `ListsMock.initialize` [lists.mock.ts:18](../../../frontend/src/app/mocks/lists.mock.ts#L18) | F19 |
| `ListsMock.listsFor` [lists.mock.ts:30](../../../frontend/src/app/mocks/lists.mock.ts#L30) | F26 |
| `ListsMock.create` [lists.mock.ts:38](../../../frontend/src/app/mocks/lists.mock.ts#L38) | F28 |
| `ListsMock.edit` [lists.mock.ts:56](../../../frontend/src/app/mocks/lists.mock.ts#L56) | F29 |
| `ListsMock.setArchived` [lists.mock.ts:63](../../../frontend/src/app/mocks/lists.mock.ts#L63) | F30, F31 |
