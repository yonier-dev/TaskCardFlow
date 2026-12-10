# KAN-33 · ST06 · Selectores y etiquetas REST

Implementada sobre `yonier@4c4734cd8855119b5940b0b1ab3b7c7b91969b00`. El tablero REST ofrece el catálogo en «Etiquetas del tablero» y el borrador de selectores en el detalle de tarjeta. Los consumidores Demo conservan sus servicios y rutas. [Contrato REST V2.1](../../../../backend/docs/api-contract.md)

## Rutas y estado

| Operación | Solicitud Angular | Confirmación y reconciliación |
| --- | --- | --- |
| EP-25 PUT /tarjetas/:cardId/selectores | CardId, `If-Match: "<selectorsVersion>"` y los cuatro campos `assigneeIds`, `labelIds`, `dueDate` y `priority`. | 200 Card. EP-11 y EP-20 releen el tablero y el detalle abierto. |
| EP-26 POST /tableros/:boardId/etiquetas | Nombre recortado de hasta 80 unidades UTF-16 y color hexadecimal de seis dígitos. | 201 Label y recarga del catálogo. |
| EP-27 PATCH /etiquetas/:labelId | Solo campos editados, sin enviar nulos. | 200 Label. Los vínculos permanecen. |
| EP-28 DELETE /etiquetas/:labelId | Sin cuerpo. | 204 sin parseo JSON. EP-11 reemplaza la proyección de todas las tarjetas afectadas y EP-20 refresca la tarjeta abierta. |

El catálogo y el directorio mínimo provienen de EP-11, en `BoardsState`. Las asignaciones usan `Person.id` de membresía. El detalle y las mutaciones reutilizan `KanbanState`, HttpClient, el interceptor de autenticación y la sesión en memoria. La proyección compartida se actualiza desde lecturas del servidor. El editor y el catálogo conservan solo el estado local de sus formularios. Al cambiar de tablero o sesión se cancelan lecturas del contexto anterior y se evita aplicar sus resultados.

ADMIN puede escribir sobre recursos activos. MIEMBRO y OBSERVADOR consultan el catálogo y los selectores. Un 403 revalida el contexto sin cerrar sesión. Un 401 protegido de la generación vigente invalida la sesión por el interceptor. Un 404 de hijo revalida el tablero. Los errores de validación y conflicto se muestran en español.

## Concurrencia y DTO

La revisión y los valores se capturan al abrir el editor. El vencimiento del DTO es un día `YYYY-MM-DD` obtenido del instante UTC de EP-20, o `null`. Las prioridades son Baja, Media, Alta o `null`; los arrays vacíos limpian vínculos. Una sola mutación del tablero puede estar en vuelo desde KanbanState.

Tras 412 o 428 se mantienen el borrador y su revisión anterior y se releen EP-11 y EP-20. «Preparar reaplicación» incorpora los cambios locales sobre el estado actualizado y deja los valores remotos intactos en campos sin edición local. En arrays, se reaplican altas y bajas locales por ID y se excluyen relaciones retiradas del directorio o catálogo. Para enviar otra escritura se requiere pulsar «Aplicar selectores». Una respuesta incierta puede disparar lecturas de reconciliación; nunca repite automáticamente la mutación.

## Validación en Arch Linux WSL

Desde la raíz:

```sh
(cd frontend && ./node_modules/.bin/tsc --noEmit -p tsconfig.app.json)
(cd frontend && npm run build && npm run build -- --configuration rest)
(cd frontend && TZ=Pacific/Auckland node --import ./tests/audit/load-typescript.mjs --test ./tests/audit/services.test.ts ./tests/audit/rest-auth.test.ts ./tests/audit/rest-boards.test.ts ./tests/audit/rest-kanban.test.ts)
(cd backend && npm run build && npm test && npm run lint && ./node_modules/.bin/tsc --noEmit --incremental false)
CI=1 NO_COLOR=1 bash backend/test/run-auth-local.sh
bash frontend/tests/integration/run-selectors-rest-local.sh
git diff --check
```

- Frontend: **50 pruebas aprobadas**, incluidos tres casos nuevos de ST06. TypeScript y compilaciones Demo y REST aprobados.
- Backend: **31 unitarias y 122 HTTP aprobadas**, con PostgreSQL local aislado y TLS. Build, TypeScript y lint aprobados, sin advertencias ni errores.
- Recorrido conectado: **1 prueba aprobada**. Ejecuta servicios y estado Angular reales con HttpClient e interceptor, transporte fetch en Node, NestJS y PostgreSQL temporal con TLS. Comprueba las cuatro rutas, los tres roles, dos sesiones ADMIN con una revisión común y un 412 real, reaplicación explícita, fecha UTC, asignaciones múltiples y una etiqueta eliminada de dos tarjetas. El fixture verifica su marcador antes de permitir la prueba y se detiene al terminar.
- La validación del recorrido no automatiza gestos ni renderizado en navegador. La compilación Angular verificó las plantillas. No hubo pruebas contra Supabase.

## Corrección posterior a la revisión manual

| Hallazgo | Causa observada | Corrección |
| --- | --- | --- |
| UI-01 | El tablero REST usaba la clase card-edit sin cargar los estilos de acciones de tarjetas del modo Demo. Chromium aplicaba fondo y texto nativos del botón. | Se reutiliza card-actions.css. El botón sigue siendo nativo, conserva foco visible y abre el detalle con Enter. |
| UI-02 | El renderizado anterior exigía ADMIN y detalle cargado para mostrar el disparador. En Chromium se verificó su presencia con EP-20 cargado; la ausencia informada en Brave no se reprodujo. La edición estaba detrás de una acción separada. | Los controles se muestran directamente a ADMIN al cargar EP-20. El primer cambio fija la revisión. MIEMBRO y OBSERVADOR conservan el resumen de lectura. |
| UI-03 | Las opciones de asociación solo se renderizaban después de abrir el borrador con el disparador. | Se muestran las etiquetas con su color y selección múltiple en el detalle. Se conserva PUT EP-25 y el catálogo separado. |
| UI-04 | El diálogo tenía tema oscuro en panel y texto pero el scrollbar heredaba configuración nativa. El margen superior del detalle reducía el espacio útil en escritorio. | El detalle activa color-scheme oscuro y colores del scrollbar, centra el diálogo dentro del alto dinámico y mantiene el cierre accesible durante el desplazamiento. |
| UI-05 | El borrador oculto también condicionaba los controles de responsables, prioridad y vencimiento. La prueba en navegador detectó además que la prioridad podía mostrarse vacía al reabrir pese a estar persistida: la selección del select se aplicaba antes de crear las opciones dinámicas. | Se muestran los cuatro controles, se añade «Limpiar selectores» sin escritura inmediata y se vincula el estado seleccionado a cada opción de prioridad. |

El editor muestra los valores confirmados antes del primer cambio, conserva los campos no editados y exige «Aplicar selectores» para escribir. EP-25–28, revisión, 412/428, sesión y reconciliación siguen en los servicios existentes.

### Validación visual conectada

Chromium Headless 159 en Arch Linux WSL, con Angular REST, NestJS y PostgreSQL temporal con TLS. Se prepararon tablero, lista, tarjeta y cuentas ficticias en el fixture. Las operaciones verificadas se hicieron desde la interfaz. El recorrido arrancó un fixture con puerto alternativo y proxy local para preservar los procesos preexistentes. Las capturas de antes y después quedaron en los entregables de la sesión.

1. Inicio de sesión como ADMIN y título oscuro.
2. Alta de dos etiquetas.
3. Edición de nombre y color, con comprobación del color calculado.
4. Apertura con Enter y controles visibles.
5. Asociación de dos etiquetas.
6. Asignación de dos responsables.
7. Cambio de prioridad.
8. Establecimiento de vencimiento.
9. Guardado con If-Match.
10. Cierre, retorno del foco y reapertura con selección.
11. Recarga, nuevo inicio de sesión y persistencia de selección, fecha y prioridad.
12. Limpieza y guardado de los cuatro selectores.
13. Eliminación de una etiqueta vinculada y reconciliación en detalle.
14. MIEMBRO y OBSERVADOR sin controles de escritura.
15. Conflicto 412 con dos ADMIN, borrador conservado, preparación sin PUT y reaplicación confirmada.

**Resultados:** 15/15, con escritorio de 1280×800 y móvil de 390×844. Se comprobó que el diálogo móvil queda dentro del viewport y que el botón Cerrar es alcanzable. Esta pasada usó Chromium Headless; Brave no se ejecutó.

**Regresión posterior:** 51 pruebas frontend aprobadas, incluida la nueva comprobación de captura de revisión en la primera edición y limpieza sin escritura. El recorrido conectado de servicios ST06 aprobó por separado. Pasaron 31 unitarias y 122 HTTP de backend, TypeScript de ambos módulos, builds Demo y REST, lint de backend con cero avisos y errores, y git diff --check. Se usaron los comandos de la sección anterior; para evitar un puerto ocupado, el recorrido de servicios se ejecutó sobre una copia temporal con el puerto alternativo del fixture. Los procesos temporales de validación se detuvieron.
