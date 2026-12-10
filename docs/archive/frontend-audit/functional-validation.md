# Validación funcional y trazabilidad

La trazabilidad se basa en las guías de producto, el [esquema SQL](../../../database/schema.sql) y el [inventario de Figma](../../frontend/design/figma-frames.json). Los identificadores RF-05, CU-16 y RN-05 se refieren al retiro de tarjeta y la integridad del historial. Los criterios provisionales figuran en el [registro de decisiones](../../integration/pending-decisions.md).

## Trazabilidad

| Actividad | Requisito o comportamiento | Prototipo | Implementación principal en src/app | Evidencia |
| --- | --- | --- | --- | --- |
| KAN-21 | Rutas, build y arranque | — | app.routes, core | A01, B01 |
| KAN-22 | Tokens, navegación, diálogos y contraste | Base común | shared/ui, styles.css y tokens.css | A02, A15, B04 |
| KAN-23 | Registro, validación y sesión simulada | 01–02 | features/auth, mocks/auth.mock | A03–A04, V2-01–02, B02 |
| KAN-24 | Crear, editar, archivar y restaurar tableros | 03–08 | features/boards, boards.mock | A05, B02 |
| KAN-25 | Roles, protección de creador y revocación | 09, 22 | kanban/members, boards.mock | A06, A12, B03 |
| KAN-26 | Perfil e identidad estable | 20–21 | features/profile, auth.mock | A07. Fotografía y confirmación de contraseña pendientes de prueba UI |
| KAN-27 | Listas, WIP y archivo | 09–11, 13–14 | kanban y lists.mock | A08, B02 |
| KAN-28 | Alta, edición y retiro de tarjeta | 09, 12, 22 | kanban/cards y cards.mock | A09, A13 |
| KAN-29 | Traslado, orden y capacidad | 16 | kanban y cards.mock | A11, B02. Escape durante el arrastre y toque pendientes |
| KAN-30 | Responsable, prioridad y vencimiento | 15 | card-dialog y cards.mock | A10, B02. Política de fechas del backend pendiente |
| KAN-31 | Etiquetas, checklist y comentarios | 09, 15, 22 | kanban/cards, labels.mock y card-activity.mock | A10, A12–A13, B02 |
| KAN-32 | Búsqueda, filtros, historial | 17–18 | card-search, board-history e history.mock | A11–A14, B02–04 |
| Métricas | Total y distribución | 19 | board-metrics y board-metrics.mock | M01, B02. Completadas y En curso requieren estados formales |
| KAN-34/35 | Responsive y validación futura | Transversal | Suite y documentación | Avance parcial. Falta cerrar la revisión de interfaz y compatibilidad |

## Última ejecución · V2.0

| ID | Cobertura y resultado | Estado final |
| --- | --- | --- |
| A01–A04, A15 | Lock, recursos, alta y sesión, contraste de campos | APROBADA |
| A05–A09 | Tableros, membresía, contraseña y perfil en servicio, listas y edición de tarjetas | APROBADA |
| A10–A14 | Selectores, colaboración, WIP, permisos, retiro, historial, aislamiento y rendimiento de filtro | APROBADA |
| M01 | Conteos, agrupación, proporción, archivo, roles y datos íntegros | APROBADA |
| V2-01, V2-02 | Cierre e intento posterior invalidan un login pendiente. Fallaron antes de la corrección | APROBADA |
| B01 | Instalación aislada, compilación y pruebas | APROBADA |
| B02 | Ciclo móvil de administración, integridad, error WIP, métricas con filtro e historial | APROBADA |
| B03 | Tres cuentas y acceso diferenciado a tarjeta y métricas | APROBADA |
| B04 | 143 mediciones de geometría y cierre de diálogos con Escape | APROBADA |
| [P02](../../integration/pending-decisions.md#validaciones-pendientes) | Fotos y confirmación de contraseña en navegador | NO EJECUTADA |
| [P03](../../integration/pending-decisions.md#validaciones-pendientes) | Escape durante arrastre sostenido y entrada táctil emulada | NO EJECUTADA |
| [P04](../../integration/pending-decisions.md#validaciones-pendientes) | Zoom real y recorrido exhaustivo de teclado | NO EJECUTADA |
| P04-L | Lector de pantalla | BLOQUEADA |
| P05 | Lighthouse | BLOQUEADA |
| P06 | Renderizado y memoria con 5000 tarjetas reales en navegador | NO EJECUTADA |

La [suite automatizada](automated-tests.md) contabiliza los casos Node. B01–B04 son comprobaciones de entorno y navegador. Los casos no ejecutados o bloqueados permanecen en el [registro de validaciones](../../integration/pending-decisions.md#validaciones-pendientes).

### Recorridos integrados

1. Administrador y móvil: registrar tres cuentas ficticias, entrar como ADMIN, crear tablero y una lista «Auditar» con WIP 1. Mover «Diseñar login» con el diálogo de teclado. Se comprobó su ubicación.
2. Colaboración: incorporar MIEMBRO y OBSERVADOR en el tablero. Entrar después con ambos y comprobar la vista de tarjeta y la ausencia de Métricas. Revocación, cambios de rol y mutaciones directas se verificaron en A06/A12, no en este recorrido visual.
3. Integridad: asignar miembro, crear y asociar etiqueta, crear checklist, marcar ítem y comentar. Archivar y restaurar la lista y volver a abrir la tarjeta. Se observó el comentario conservado y el evento de restauración en el historial.
4. Error controlado: intentar agregar otra tarjeta a «Auditar» llena. Se observó el rechazo WIP y se canceló el diálogo.
5. Navegación: inicio/cierre de sesión, apertura de tablero y diálogos y cierre mediante Escape. Retroceso, recarga y URLs directas no se repitieron sistemáticamente en V2.
6. Métricas: buscar un texto sin coincidencias y abrir Métricas. Se observaron cuatro tarjetas del tablero completo después del traslado y el alta rechazada. Las mutaciones adicionales se verificaron en M01.
7. Se usó viewport móvil con entrada de navegador convencional. El registro de consola capturado al final del recorrido no devolvió avisos ni errores.

En la comprobación posterior a la corrección se repitieron registro, inicio de sesión, creación de tablero, apertura de métricas, Escape y cierre de sesión. La consola observada no mostró errores.

## Evidencia histórica específica · V1.0

Las identificaciones B01–B09 de esta tabla son de V1.0. Sus resultados son independientes de B01–B04 de V2.0. V1.0 documentó 29 casos de matriz, con 24 aprobados, 0 fallidos al cierre, 1 bloqueado y 4 sin ejecutar.

| ID · Jira | Tipo | Precondición y operación | Resultado esperado y observado | Estado |
| --- | --- | --- | --- | --- |
| B01 · 21 | CLI | `npm ci --dry-run --ignore-scripts` con copias aisladas de manifest y lock | Resolución correcta sin alterar dependencias instaladas | APROBADA |
| B02 · 21 | CLI | `npm run build` y consulta a localhost:4200 | Build sin aviso de presupuesto y HTTP 200 | APROBADA |
| B03 · 21–23 | Navegador | Enviar registro vacío, registrar, entrar y recargar Kanban | Error comprensible, acceso válido y redirección al recargar. Consola observada sin avisos | APROBADA |
| B04 · 24, 27–32 | Navegador | Crear tablero/lista WIP, mover con teclado, etiquetar, completar ítem, comentar, filtrar y archivar/restaurar | Datos conservados tras restaurar tablero y lista. Filtros bloquean el movimiento | APROBADA |
| B05 · 25, 32 | Navegador | Tres cuentas en un tablero, buscar como MIEMBRO y OBSERVADOR | Ambos consultan tarjetas. Historial y movimiento reservados a ADMIN | APROBADA |
| B06 · 22–32 | Navegador | 26 estados × 7 tamaños y cierre de edición con Escape | 182 mediciones sin desbordamiento horizontal de página observado. Foco restaurado al cerrar | APROBADA |
| B07 · 21 | CLI | `npm audit --json` | 0 avisos en el lock auditado | APROBADA |
| B08 · 29 | Navegador | A 1180 × 740, arrastrar «Diseñar login» hacia En progreso y después soltar fuera del tablero | Primer movimiento aplicado, segundo descartado y tarjeta conservada | APROBADA |
| B09 · 21–32 | CLI | Ejecutar la suite con `--coverage` | Informe real de V8 por cada módulo cargado. Ver [validación](automated-tests.md) | APROBADA |
