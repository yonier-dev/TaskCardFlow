# KAN-33 · ST-03 · Listas, tarjetas y Kanban REST

**ST-03 implementada y verificada.** Base publicada `yonier@bd49b61`. Se reutilizaron la sesión, el interceptor, la separación de modos, el contexto de tableros y el marcador de aislamiento de los cortes anteriores. [Contrato REST V2.1](../../api/rest-v2.1.md)

| Operación | Aplicación en Angular |
| --- | --- |
| EP-11 · GET /tableros/:boardId/kanban | Fuente del contexto, el rol, las columnas y el WIP. |
| EP-16 · GET /tableros/:boardId/listas/archivadas | Consulta bajo demanda para ADMIN y MIEMBRO. |
| EP-17 · POST /tableros/:boardId/listas | Alta ADMIN con nombre y límite opcional. La posición y categoría proceden del servidor. |
| EP-18 · PATCH /listas/:listId | Edición dispersa de nombre y límite para ADMIN. Omitir conserva el campo y null elimina el límite. |
| EP-19 · PATCH /listas/:listId/archivo | ADMIN archiva con confirmación o restaura desde el inventario de archivadas. |
| EP-20 · GET /tarjetas/:cardId | Los tres roles consultan tarjeta, selectores, checklist y comentarios. Se muestra el nombre del autor recibido, incluida una persona que ya salió del tablero. |
| EP-21 · POST /listas/:listId/tarjetas | ADMIN y MIEMBRO crean en una lista activa. Si la API rechaza el último cupo concurrente, se conserva el borrador y se actualiza el WIP del tablero. |
| EP-22 · PATCH /tarjetas/:cardId | ADMIN y MIEMBRO envían solo título o descripción modificados. Una descripción vacía se envía como null. Los selectores quedan fuera del cuerpo. |
| EP-23 · DELETE /tarjetas/:cardId | ADMIN confirma el retiro lógico. Se admite 204 sin parsear cuerpo y se recompone la capacidad desde EP-11. |

## Arquitectura y permisos

[ListsHttp y CardsHttp](../../../frontend/src/app/features/kanban/rest/kanban-http.ts) reutilizan el contexto HTTP protegido. Los [adaptadores](../../../frontend/src/app/features/kanban/rest/kanban.dto.ts) se comparten con EP-11 y conservan posición, fechas, categoría nullable, identificadores y revisión de selectores. [BoardsState](../../../frontend/src/app/features/boards/rest/boards-state.ts) sigue siendo la fuente compartida del contexto activo. [KanbanState](../../../frontend/src/app/features/kanban/rest/kanban-state.ts) administra cargas de archivadas y detalle, y coordina escrituras sin duplicar el estado del tablero.

El contexto, las listas y las tarjetas se invalidan al cambiar su ámbito. Las lecturas comparten la solicitud en curso y se cancelan al cerrar el detalle o cambiar de tablero o sesión. Las escrituras reconciliadas vuelven a leer EP-11 y EP-16 cuando corresponde. Ante una escritura incierta se ofrece verificar el tablero y se evita el reenvío automático. 403 y 404 provocan una revalidación explícita; se conserva una sesión válida y se descartan resultados ajenos al contexto. Se mantiene el diálogo y su borrador ante un error de operación.

Los formularios validan nombres de hasta 120 unidades UTF-16, títulos de hasta 200 y WIP nulo o entero entre 1 y 2147483647. La ocupación, límite, disponibilidad y estado lleno se leen de EP-11. Un límite reducido o una lista restaurada pueden quedar sobreocupados; la admisión se bloquea y los datos de las tarjetas se conservan. Los conflictos concurrentes se resuelven en el servidor.

La [vista Kanban REST](../../../frontend/src/app/features/kanban/board-context.html) usa el diálogo y los estilos existentes. ADMIN gestiona listas y retira tarjetas; MIEMBRO consulta archivadas y crea o edita tarjetas; OBSERVADOR consulta tablero activo y detalles. La navegación de Demo sigue siendo la opción predeterminada. En REST, movimiento, drag and drop, selectores y colaboración permanecen fuera del alcance de escritura. La verificación comprueba acceso en cada petición, al entrar y tras la reconciliación, sin polling.

## Validación

| Comprobación | Resultado |
| --- | --- |
| Línea base frontend, antes de editar | 39 pruebas aprobadas. |
| Suite frontend tras el cambio | 47 aprobadas, incluidas 8 nuevas de adaptación, rutas, WIP, campos parciales, 204, roles y concurrencia. |
| TypeScript y builds | TypeScript, build Demo y build REST correctos. |
| Suite HTTP del backend | 81 aprobadas, incluidas 7 de listas y 10 de tarjetas. |
| Edge, Angular, NestJS, CORS real y PostgreSQL aislado | Dos cuentas ficticias, tres roles. Tablero vacío, WIP inválido bloqueado, alta y renombre de lista, archivo y restauración, detalle, edición por MIEMBRO y lectura por OBSERVADOR. Dos formularios concurrieron por el último cupo: uno recibió 201 y el otro 409 WIP_FULL. Ambas vistas confirmaron disponibilidad cero. El retiro 204 despejó la tarjeta y devolvió un cupo. |
| Documentación y Git | Referencias relativas verificadas y git diff --check correcto. |

El navegador usó una tarjeta creada en ST-03, con checklist y comentarios vacíos. El autor histórico, el checklist con ítems y la preservación de selectores se comprobaron con respuestas controladas y la suite aislada del backend. Los resultados no incluyen un recorrido automatizado contra Supabase compartido.

## Reproducción

1. Arrancar el [fixture aislado de ST-01](01-http-authentication.md#reproducción-del-recorrido) y Angular en REST local. Antes de cualquier escritura, verificar que `/__kan33_fixture` devuelve el marcador `kan33-local` y la base `kan33_isolated`.
2. Registrar dos cuentas ficticias en sesiones independientes. Crear un tablero como A e incorporar a B como MIEMBRO. Abrir el tablero desde ambos contextos. Crear una lista con límite 1 como A y volver a abrir el Kanban de B para obtener la lista.
3. Abrir el alta de tarjeta en ambos contextos antes de enviar. Confirmar simultáneamente. Comprobar 201, 409 WIP_FULL y una sola tarjeta en las dos proyecciones. Editar la descripción como B. Archivar y restaurar la lista como A y comprobar que sigue llena. Cambiar a B a OBSERVADOR y reabrir su contexto para comprobar el detalle en lectura. Retirar la tarjeta como A y comprobar un cupo disponible.
4. Desde `frontend/`, ejecutar `node --enable-source-maps --import ./tests/audit/load-typescript.mjs --test ./tests/audit/*.test.ts`, `./node_modules/.bin/tsc --noEmit -p tsconfig.app.json`, `npm run build` y `npm run build -- --configuration production,rest`. Desde la raíz, ejecutar `bash backend/test/run-auth-local.sh` para la suite HTTP aislada.
