# Flujos de datos y efectos

Las entradas son las formas observadas en código y DOM. No representan DTO de red. Los resultados booleanos y discriminantes actuales pertenecen a los mocks. Las líneas y restricciones de rol se desarrollan en el [inventario](01-functional-inventory.md).

| ID | Acción | Entrada | Lectura previa, salida o cambios | Almacenamiento o dependencia |
| --- | --- | --- | --- | --- |
| F01 | Registro | name:string y email:string requeridos, trim, nombre ≤120, correo ≤254 y formato Angular; password:string no vacío | Consulta socio por correo normalizado tras huella; UUID, cuenta sin foto; success/duplicate/invalid | usuarios |
| F02 | Ingreso | email/password requeridos, correo normalizado; AbortSignal local | Relee cuenta tras huella; intento último y no abortado; activa sesión, navega a boards; error genérico | usuarios |
| F03 | Salir | Sin cuerpo de dominio | Invalida intentos, limpia sesión y navega con replaceUrl; conserva cuentas y datos en memoria | — |
| F04 | Guard y estado de cuenta | Identidad actual, navegación protegida | Sesión ausente redirige a login; observable derivado de ID activo | usuarios |
| F05 | Feedback y cancelación de auth | Campo editado, formulario válido, pendiente y destrucción | Limpia errores por campo; evita duplicar submit; cancela login al destruir; registro deja aviso para ingreso posterior | — |
| F06 | Abrir perfil y mostrar cuenta | DemoUser, disparador HTMLElement | Carga name/email/photo, iniciales si aplica, prepara foco | usuarios |
| F07 | Seleccionar y previsualizar foto | File JPEG/PNG/WebP, tamaño 1..2 097 152 bytes; MIME de navegador | FileReader Data URL, aborta lectura previa al aceptar nuevo archivo, reporta invalidación/lectura fallida; guardar bloqueado durante lectura | — |
| F08 | Guardar nombre, correo y foto | Name/email obligatorios, mismas longitudes de registro; photo:string o null | Mismo UUID y huella, detecta duplicado salvo propia cuenta; trata foco del correo; preserva membresías y autorías | usuarios |
| F09 | Abrir, cancelar y limpiar contraseña/perfil | Disparador y modo; no envía borradores | Restaura foco, aborta lectura o solicitud pendiente, vacía campos y mensajes | — |
| F10 | Cambiar contraseña | Actual, nueva y confirmación no vacías, nueva=confirmación en UI; AbortSignal | Comprueba huella actual y cuenta activa tras operación; sin longitud mínima, sin invalidar sesión; foco del actual ante error | usuarios |
| F11 | Inventario de tableros propios | Identidad actual | BoardSummary[] por membresía, con rol, creador, nombre, fecha y archivo; incluye archivados | tableros, miembros_tablero |
| F12 | Cambiar vista/seleccionar tablero | Estado activo/archivado y BoardSummary | La selección deriva por ID o primer tablero; abre Kanban solo para activo; tablero archivado se selecciona para gestión sin entrar | — |
| F13 | Abrir y cancelar diálogo | Acción create/rename/archive/restore, tablero y disparador | Precarga nombre, exige selección gestionable, cancelar no altera datos, foco al cerrar | — |
| F14 | Crear tablero | Nombre trim no blanco ≤120 | Genera Board UUID y membresía ADMIN propia, historial; selecciona nuevo tablero | tableros, miembros_tablero, historial |
| F15 | Renombrar tablero | ID y nombre no blanco ≤120 | Actualiza nombre, mismo nombre es éxito sin evento; falla si archivado o no gestionable | tableros, historial |
| F16 | Archivar tablero | ID, true | Confirmación; conserva descendientes, revoca acceso activo; estado repetido falla | tableros, historial |
| F17 | Restaurar tablero | ID, false | Confirma, conserva estados propios de hijos; repetición falla | tableros, historial |
| F18 | Entrar y reaccionar a pérdida de acceso | boardId de ruta y sesión | Carga contexto por membresía, effect devuelve a boards o login si se pierde el acceso; variante O de solo lectura | tableros, miembros_tablero |
| F19 | Inicialización demo | boardId sin registros locales | En primera apertura crea tres listas demo y tarjetas demo sin eventos individuales; solo mecanismo de simulación | listas, tarjetas |
| F20 | Consultar lista de gestión | boardId | BoardMember[] incluye email y creador; sin permiso devuelve [] | miembros_tablero, usuarios, tableros |
| F21 | Consultar directorio de tarjetas/filtros | boardId y conjunto de membership IDs | BoardPerson[], nombre e IDs sin correo; miembros de cualquier rol resultan elegibles en el mock | miembros_tablero, usuarios |
| F22 | Incorporar por correo | Correo válido ≤254 y role enum | Membresía nueva; unknownUser, duplicate, invalidRole, forbidden; evento, limpia alta al éxito | usuarios, miembros_tablero, historial |
| F23 | Preparar cambio o retiro; cancelar | BoardMember y opción | Subvista, precarga rol; cancelación restaura lista/foco, sin mutación | — |
| F24 | Cambiar rol | boardId, userId de objetivo, nuevo rol válido | Devuelve success si rol igual para no creador, creator/notFound/forbidden/invalidRole según caso; registra cambio | miembros_tablero, tableros, historial |
| F25 | Confirmar retiro | boardId, userId de objetivo | Emite miembro retirado; elimina su membership ID de responsables y actualiza timestamps en mock, conserva autorías; evento | miembros_tablero, asignaciones, tarjetas, historial |
| F26 | Leer listas activas/archivadas | boardId | BoardList[], para Kanban separa activas/archivadas; tablero ajeno o archivado da [] | listas, tableros, miembros_tablero |
| F27 | Seleccionar, abrir edición o consultar archivadas | id de lista y acción; selección visual | Precarga nombre y WIP; foco, cierre y cancelación locales; botón restaurar deshabilitado a M | — |
| F28 | Crear lista | name trim ≤120 no blanco; wipLimit entero 1..2147483647 o null | UUID, siguiente posición max+1, selecciona; evento; sin acceso o inválido falla | listas, tableros, historial |
| F29 | Editar nombre y WIP | id, name y wipLimit con mismos límites; UI detecta badInput | Una edición conjunta y evento si cambia; admite WIP por debajo del conteo activo | listas, historial |
| F30 | Confirmar archivo | id y true | Oculta tarjetas, no elimina ni modifica hijos; foco vuelve a lista/encabezado; evento | listas, historial |
| F31 | Restaurar lista | id y false | Restituye visibilidad manteniendo orden e hijos; no recalcula WIP para autorizar; evento | listas, tarjetas, historial |
| F32 | Leer tarjetas del Kanban | boardId | Map por lista, excluye archivadas y retiradas, orden por posición; la UI representa también listas vacías | tarjetas, listas, asignaciones, tarjetas_etiquetas |
| F33 | Abrir detalle, editar o confirmar retiro | CardAction y disparador | Contexto board/list/card, precarga formulario; detalles consumen checklist/comentarios/labels; cerrar borra acción | tarjetas, listas, asignaciones, tarjetas_etiquetas |
| F34 | Crear tarjeta | title obligatorio trim ≤200; description nullable, sin máximo definido | UUID, orden final, timestamps, selectores vacíos; evento; false si llena, inválida o inaccesible | tarjetas, listas, historial |
| F35 | Editar título y descripción | id, title requerido trim ≤200, description trim o null | Marca updatedAt y registra si difiere; no toca relaciones ni selectores | tarjetas, historial |
| F36 | Retirar tarjeta confirmada | CardAction remove y confirmar | Marca removed, actualiza fecha, conserva dependencias, desaparece de vistas activas; libera cupo y genera evento | tarjetas, historial |
| F37 | Preparar traslado por diálogo | Card, destino, selección antes de otra tarjeta o final | Excluye tarjeta en candidatos, reinicia ancla/error al cambiar lista, suprime click tras drag; cancelar no mueve | — |
| F38 | Arrastre, desplazamiento y cancelación | PointerId, coordenadas, lista y tarjeta objetivo | Captura puntero, umbral 6 px, borde 26 px/desplaza 18 px, ancla por mitad de tarjeta; Escape/pérdida limpian estado | — |
| F39 | Traslado o reordenamiento confirmado | boardId, sourceId, cardId, destinationId, beforeId:string o null; UI bloquea con filtros | Retorna success/forbidden/unavailable/full; al mover consume WIP destino, reorden interno no; mismo lugar es no-op; guarda orden y evento | tarjetas, listas, historial |
| F40 | Ocupación e indicador WIP | wip nullable y conteo sin filtrar | NULL ilimitado, llena si n≥límite, cupo habilita alta y traslado. No se deriva del conteo filtrado | listas, tarjetas |
| F41 | Abrir o cancelar borrador | Card y catálogo/directorio | Copia responsables, fecha, prioridad y etiquetas; cancelar descarta borrador relacional | — |
| F42 | Añadir/quitar responsables y mostrar nombres | Membership IDs, sin repetidos | Actualiza borrador y limpia select; no persiste hasta aplicar | — |
| F43 | Elegir/quitar vencimiento y elegir prioridad | dueDate YYYY-MM-DD o vacío; Baja/Media/Alta/null | Borrador; la plantilla solo elige una de tres prioridades y carece de acción para quitarla; quita fecha con botón | — |
| F44 | Aplicar conjunto de selectores | assigneeIds requerido, labelIds opcional, dueDate string y priority nullable | Valida duplicados, pertenencia, fecha real cuatro dígitos sin año 0000, enum; almacena medianoche UTC; cambia conjunto y evento único; no-op si equivalente | tarjetas, asignaciones, tarjetas_etiquetas, miembros_tablero, etiquetas, historial |
| F45 | Consultar catálogo y resolver etiquetas | boardId, ids de etiquetas | Catálogo BoardLabel[], resuelve nombres y colores para tarjetas; ids ajenos/inexistentes no aparecen | etiquetas, tarjetas_etiquetas |
| F46 | Asociar/desasociar en borrador | id existente de catálogo, no repetido | Escribe selected[] en memoria, limpia select y restaura foco al quitar; persistencia en aplicar | — |
| F47 | Abrir catálogo, editar borrador y cancelar | BoardLabel opcional, estado edición o confirmación | Color por defecto #8ca9f8; al editar carga minúsculas; limpia campos y mensajes | — |
| F48 | Crear etiqueta | Nombre trim ≤80 no blanco, color hex #RRGGBB | UUID asociado al tablero, normaliza hex a mayúsculas, evento y feedback; persiste al guardar catálogo independientemente de aplicar selectores | etiquetas, historial |
| F49 | Editar etiqueta | id, nombre y color válidos | Actualiza catálogo y evento si cambia, éxito sin evento si igual | etiquetas, historial |
| F50 | Confirmar eliminación del catálogo | id de etiqueta y confirmación | Elimina vínculos vía removed$ en tarjetas y en borrador actual, cambia updatedAt en mock y registra evento | etiquetas, tarjetas_etiquetas, tarjetas, historial |
| F51 | Leer checklist y progreso | CardContext | Checklist o undefined, cuenta completados localmente, elementos ordenados por array | checklists, items_checklist |
| F52 | Preparar/cancelar edición o eliminación | ChecklistItem opcional, acción | Carga borrador, cancela sin escribir, estados deleting/renaming/editing y feedback | — |
| F53 | Crear y renombrar checklist | Nombre trim no blanco ≤120 | Máximo uno por tarjeta; alta items []; renombrar conserva items; éxito/no-op para mismo nombre; registra cambios | checklists, historial |
| F54 | Eliminar checklist confirmado | Contexto y confirmación | Elimina conjunto e ítems, reinicia formularios/estados; evento | checklists, items_checklist, historial |
| F55 | Añadir/editar ítem | Descripción trim no vacía sin máximo; id para editar | Alta UUID e incompleto al final, edición conserva estado, actualiza progreso y evento | items_checklist, checklists, historial |
| F56 | Marcar/desmarcar ítem | Item ID y booleano desde checked | Recalcula progreso; vuelve al checked previo si falla; no-op si mismo valor | items_checklist, historial |
| F57 | Quitar ítem confirmado | Item ID y confirmación | Elimina ítem recalculando progreso, resetea estados y registra evento | items_checklist, historial |
| F58 | Consultar comentarios y autor | Contexto y authorId | Array de publicación; muestra nombre actual o Usuario, tiempo localizado; permite autor que dejó tablero | comentarios, usuarios |
| F59 | Publicar comentario | Contenido trim no vacío sin máximo | UUID, actor autenticado y fecha; evento, reseteo y mensaje; false ante falta de acceso | comentarios, usuarios, historial |
| F60 | Buscar en título y descripción | query string sin máximo explícito | trim, compacta espacios, minúsculas es; no elimina diacríticos, cuenta coincidencias y mantiene columnas | — |
| F61 | Filtrar por responsable, etiqueta, prioridad, vencimiento | Arrays de IDs, prioridades y estados none/overdue/today/upcoming | OR intracategoría, AND entre categorías; hoy local del navegador, fechas ISO comparadas por día; oculta acciones de movimiento | — |
| F62 | Limpiar y reconciliar criterios | Grupo/criterios y contexto | Limpia grupo o todo, reset al cambiar tablero y elimina IDs de etiquetas y responsables que desaparecieron | — |
| F63 | Leer historial de tablero | boardId | ActivityEntry[] reciente primero, actor almacenado al registrar, detalle, instante e ID de tarjeta opcional; diálogo vacío si sin eventos | historial, usuarios |
| F64 | Registrar eventos de dominio | boardId, action, detail, cardId:string o null | UUID, actorId/actorName de sesión, timestamp e inserción al frente; sin modificación desde UI | historial |
| F65 | Consultar métricas generales y por lista | Colección completa de listas y tarjetas | total, filas {id,name,count,relative}; relative contra máximo de lista; no cuenta archivadas ni retiradas; Completadas/En curso sin datos | listas, tarjetas |
| F66 | Menú, enlaces, diálogo nativo y foco | Inputs de sesión/apariencia y disparador | Eventos de perfil y salir, enlaces RouterLink, modal showModal sin reapertura, foco al cerrar si conectado y señal closed | — |
| F67 | Catálogo de diseño y ejemplos | Controles del catálogo y ejemplos de diálogo | Notices y acciones visuales sin cambiar cuenta ni eliminar recursos reales | — |
| F68 | Raíz, ruta desconocida y Home | URL | Raíz y wildcard redirigen a login; Home existe pero router no lo registra; sin flujo operativo | — |
| F69 | Cargar estilos y formatos derivados | Instantes y metadatos ya cargados | Formatea vencimiento UTC, instante de historial con DateTimeFormat es local; roles, iniciales y estados visuales son proyecciones locales | — |

## Escrituras que requieren una frontera transaccional

- Alta de tablero: fila, membresía ADMIN exigida al confirmar y evento. Cualquier fallo debe revertir las tres partes.
- Miembros: validar actor y creador, cambiar o eliminar membresía y registrar; la eliminación dispara cascada hacia asignaciones. El mock cambia marcas temporales de tarjetas, efecto que el DDL no aplica si solo cambian tablas de vínculo.
- Alta, traslado y restauraciones con ocupación: interpretar destino/ancla tras comprobar el estado bajo bloqueo compartido. `examples.sql` ilustra bloquear tablero al agregar listas y listas en orden fijo al mover; el DDL permite diferir unicidad. Contar activas, guardar orden y evento antes de confirmar. Bloquear también las operaciones concurrentes que reduzcan WIP o cambien visibilidad.
- Selectores: validar relaciones y campos juntos, guardar prioridad/fecha y deltas de asignaciones/etiquetas, actualizar la tarjeta según política de timestamp y registrar un evento coherente. La edición del catálogo dentro del diálogo es una escritura independiente del borrador de asociación.
- Retiro: actualizar la marca conservando filas dependientes y crear evento. Archivar lista o tablero modifica solo su bandera. Evitar que una escritura sobre un descendiente se cuele después de archivar un ancestro.
- Seguimiento: mantener unicidad de checklist, posición de ítems, autoría de comentarios y eventos en la misma unidad que la operación. La lectura de detalle debe reconciliarse cuando una mutación o cascada altere vínculos.
- Identidad: unicidad ante registro/edición concurrentes, evitar cambio de contraseña de sesión cancelada o credencial obsoleta, y aplicar una eventual revocación de sesión de manera coherente. El diseño de sesión sigue pendiente.
