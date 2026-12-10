# KAN-33 · ST-02 · Tableros, miembros y permisos REST

**ST-02 implementada y verificada.** Base `yonier@c55f7f7`, con ST-01 e identidad visual publicadas. Se reutilizaron HttpClient, API_BASE_URL, interceptor y sesión de ST-01. [Contrato REST V2.1](../../api/rest-v2.1.md)

| Operación | Resultado en Angular |
| --- | --- |
| EP-07 · GET /tableros | Inventario de pertenencias. Activos y archivados se filtran localmente. |
| EP-08 · POST /tableros | Alta real desde el formulario. El servidor devuelve el creador como ADMIN. |
| EP-09 · PATCH /tableros/:boardId | Renombre de tablero activo por ADMIN. |
| EP-10 · PATCH /tableros/:boardId/archivo | Confirmación de archivo o restauración por ADMIN. |
| EP-11 · GET /tableros/:boardId/kanban | Contexto autorizado para A/M/O. Agrupa tarjetas por lista, conserva listas vacías y usa el WIP recibido. |
| EP-12 · GET /tableros/:boardId/miembros | Padrón administrativo bajo demanda para ADMIN de tablero activo. |
| EP-13 · POST /tableros/:boardId/miembros | Alta de usuario registrado con correo normalizado y rol. El formulario distingue duplicado y cuenta inexistente. |
| EP-14 · PATCH /tableros/:boardId/miembros/:userId | Cambio de rol por UUID de cuenta. La autodegradación purga el padrón y cierra la gestión. |
| EP-15 · DELETE /tableros/:boardId/miembros/:userId | Retiro tras confirmación y tratamiento de 204 sin cuerpo. Se relee EP-11 para proyectar la cascada de asignaciones. El autorretiro elimina el contexto local y vuelve al inventario. |

## Componentes y consistencia

[BoardsHttp](../../../frontend/src/app/features/boards/rest/boards-http.ts) separa el transporte de [los adaptadores](../../../frontend/src/app/features/boards/rest/board.dto.ts). Se conserva `Member.id` para la membresía y `Member.userId` para la ruta, y `Person` solo proyecta identificadores y nombre. El [estado compartido](../../../frontend/src/app/features/boards/rest/boards-state.ts) enlaza inventario, contexto y padrón con la generación de sesión. Cada lectura en curso se comparte en su ámbito y se cancela cuando se invalida. Una respuesta que ya no corresponde al tablero o la sesión se descarta. Cuando una escritura obsoleta puede afectar datos todavía pertinentes, solo inicia una relectura del ámbito actual.

Las confirmaciones de escritura actualizan o releen las proyecciones. Las solicitudes inciertas sugieren revisar el estado actualizado, sin reenvío automático. Un 404 de alta se distingue de pérdida de acceso con EP-11. Un 403 conserva la sesión y obliga a comprobar de nuevo la autorización. Un tablero ausente, ajeno o archivado en EP-11 lleva al inventario con un aviso genérico. El servidor aplica roles, protección del creador y cascadas. El cliente oculta las acciones que el rol conocido impide y limpia los correos cuando se pierde el ámbito administrativo.

Se reutilizan los formularios de [tableros](../../../frontend/src/app/features/boards/) y [miembros](../../../frontend/src/app/features/kanban/members/). La [vista REST del contexto](../../../frontend/src/app/features/kanban/board-context.ts) muestra listas y tarjetas en lectura, con los estilos y la navegación vigentes. En REST, el avatar conserva el nombre accesible de la cuenta y la salida está disponible. Perfil, mutaciones de listas y tarjetas, y funcionalidades de etapas posteriores permanecen fuera del corte. Los cruces de acceso por terceros se detectan al abrir y reconciliar datos. Este corte no introduce polling. Demo permanece predeterminado y usa sus propios servicios mock.

## Evidencia

| Comprobación | Resultado |
| --- | --- |
| Línea base del frontend | 31 pruebas aprobadas antes de editar. |
| Suite completa tras el cambio | 39 aprobadas, incluidas ocho nuevas de adaptadores, cliente, permisos, reconciliación y concurrencia. |
| TypeScript y builds | TypeScript, build Demo y build REST correctos. |
| Backend local | 81 pruebas HTTP/integración aprobadas, incluidas 12 de tableros y 9 de miembros. |
| Edge · Angular, NestJS, PostgreSQL y CORS real | Dos cuentas ficticias. Inventario vacío, alta 201, renombre, archivo y restauración 200; Kanban vacío; padrón ADMIN; cuenta inexistente 404, alta 201 y duplicado 409; acceso MIEMBRO y OBSERVADOR sin consulta al padrón, protección del creador en UI, autodegradación 200 y autorretiro 204 con retorno al inventario. El recorrido observó los nueve endpoints autorizados. |
| Revisión documental y Git | Enlaces relativos comprobados y git diff --check correcto. |

El recorrido de navegador comenzó tras verificar el marcador del fixture y usó un tablero vacío. La cascada de asignaciones sobre tarjetas existentes se comprobó en la suite aislada del backend. Las carreras de sesión y tablero y la incertidumbre de escritura se probaron con respuestas controladas en Angular. El despliegue y Supabase quedan fuera de la evidencia.

## Reproducción

1. Preparar el [fixture aislado de ST-01](01-http-authentication.md#reproducción-del-recorrido) y Angular en modo REST local. Verificar el marcador `/__kan33_fixture` antes de registrar cuentas o escribir.
2. Registrar dos cuentas ficticias. Con A, crear un tablero, editar el nombre, archivar y restaurar. Abrir el Kanban y comprobar el estado vacío. Abrir Miembros y agregar a B. Comprobar correo inexistente y alta duplicada.
3. Entrar con B como MIEMBRO y después como OBSERVADOR cambiando el rol desde A. Comprobar que ambos pueden abrir el tablero y que no se solicita el padrón. Dar ADMIN a B desde A. Con B, degradar su propio rol y comprobar el cierre del diálogo. Volver a otorgarle ADMIN y retirar su propia membresía con confirmación.
4. Desde `frontend/`, ejecutar `node --enable-source-maps --import ./tests/audit/load-typescript.mjs --test ./tests/audit/*.test.ts`, `./node_modules/.bin/tsc --noEmit -p tsconfig.app.json`, `npm run build` y `npm run build -- --configuration production,rest`. Desde la raíz, `bash backend/test/run-auth-local.sh` ejecuta la suite HTTP contra un clúster independiente.
