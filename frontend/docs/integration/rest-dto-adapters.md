# Correspondencia entre DTO REST y modelos Angular

Las formas de transporte se definen en [REST V2.1, sección 4](../../../backend/docs/api-contract.md#4-tipos-y-proyecciones). La [matriz](rest-traceability.md) identifica entradas y salidas por operación. Definir tipos de transporte por contrato, adaptadores puros para lectura y constructores de solicitudes por comando. Los campos obligatorios en respuestas incluyen valores nulos y arrays vacíos. En PATCH la ausencia conserva, null limpia solo cuando se permite y un objeto vacío evita el envío. Las respuestas 204 se tipan como void y la capa de comandos usa el estado confirmado para reconciliar.

| DTO | Destino y reglas |
| --- | --- |
| User / Login | User alimenta el perfil y la identidad de sesión, preserva id de cuenta y photo nullable. Login solo entrega la credencial al servicio de sesión; se conserva expiresIn y se expone User a la vista. Registro devuelve User con photo null. |
| BoardSummary | Proyectar al modelo existente con rol contextual, creatorId de usuario y archived. Mantener orden devuelto y derivar grupos activos/archivados de la misma colección. |
| Member / Person | Mapear Member a BoardMember y Person a BoardPerson. En EP-14/15 usar Member.userId en URL. En Card.assigneeIds y EP-25 usar Person.id o Member.id del mismo tablero. No derivar identidad por nombre/correo ni usar EP-12 como directorio para otros roles. |
| List | Conservar List.category como TODO, IN_PROGRESS, DONE o null en el DTO o modelo de lectura extendido. BoardList carece de categoría; no deducirla por nombre ni enviarla en altas o edición. Preservar posición y wipLimit nullable. |
| Card | Card coincide en contenido principal y carece de selectorsVersion en Angular. Añadirla en el modelo de lectura usado por el borrador. Preservar position, timestamps UTC, description nullable, prioridad Baja/Media/Alta o null y arrays completos de IDs. EP-22 solo emite texto editado. |
| Selectores | Abrir con revisión de CardDetail; el mock recibe labelIds opcional y fecha vacía. Construir PUT con los dos arrays completos, deduplicados y validados con catálogos vigentes, dueDate YYYY-MM-DD o null y prioridad nullable. Para mostrar fecha, usar dueAt.slice(0,10) o vacío y formatear UTC. Enviar If-Match con la revisión original entre comillas. No usar updatedAt ni recalcular hash en el navegador. |
| Kanban / Wip | Inicializar un grupo vacío por lista y agrupar cards por listId conservando orden. Conservar board, people, labels y un índice wip por lista como una sola proyección. Usar activeCount, available y full de servidor, con limit/available null para ilimitada. Una lista puede estar sobreocupada; available se trunca a cero. |
| CardDetail | Vincular card con checklist nullable y comments ordenados. Adaptar null a ausencia visual del checklist, preservarlo en transporte. Mantener permiso de lectura del detalle y deshabilitar comandos según rol y disponibilidad. |
| MoveResult | Proyectar cada fila listId/cards/wip y reemplazar el grupo completo, incluso vacío. En reordenamiento viene una fila; no reconstruir a partir de índices filtrados ni enviar position. beforeId null anexa. |
| Label | Identidad por id, ámbito boardId, nombre hasta 80 y color #RRGGBB canónico. Asociar/quitar localmente en borrador; CRUD del catálogo es una escritura independiente. |
| Checklist / Item | Mapear tipos existentes; conservar ids cardId/checklistId y orden de servidor. Progreso es derivado y el estado completed se envía como booleano. Tras borrar checklist conservar comentarios; tras borrar ítem actualizar progreso. |
| Comment | Extender CardComment con authorName recibido; authorId identifica usuario, incluso si ya salió del tablero. El POST envía solo content. No consultar el padrón ni inventar un nombre. Mostrar createdAt en la zona de presentación. |
| Activity | Extender ActivityEntry para actorName nullable por historial legado y cardId nullable. Mostrar «Nombre histórico no disponible» cuando corresponda. Conservar eventos de tarjetas retiradas y acciones desconocidas como texto. |
| Metrics | total y rows {id,name,count,relative} desde API, incluso filas vacías y sin relación con filtros. completed e inProgress son null. No inferir indicadores por nombres, categorías o las vistas locales. |
| ApiError | code y message requeridos, field opcional. Mapear campo contractual a control, con mensaje genérico si falta forma válida. No propagar detalles de proxy, credenciales ni cuerpo de petición a la vista. |

## Brechas que afectan a las vistas

- El flujo demo siembra recursos y consulta datos compartidos en el mismo proceso. El modo REST exige vistas vacías y cargas asíncronas. El padrón con correos solo se consulta como ADMIN; los selectores y filtros consumen Person sin correo.
- Profile usa hoy su actualización síncrona de nombre/correo/foto. El PATCH disperso y la reautenticación al cambiar correo exigen comparar contra la última versión confirmada. Alinear contraseña nueva y confirmación con 8–128 puntos de código y contraseña actual con 1–128, sin trim. Mantener validación de correo recortado y normalizado, nulidad de foto y feedback de límites.
- El arrastre usa copia síncrona y WIP local, la edición de tarjeta no trae revisión y el detalle simulado atribuye autores por directorio. Cada brecha cambia la fuente de la vista y requiere una prueba de regresión del flujo afectado.
- El cálculo demo de métricas y sus indicadores de plantilla no acredita EP-38. Categoría es solo lectura y los dos indicadores reservados siguen indisponibles.
