# TaskCardFlow · Auditoría de producción del 11 de diciembre de 2026

**Dictamen: NO-GO para publicación.** La validación local cubre el contrato REST, el editor y los recorridos principales. Quedan por comprobar el ingreso Vercel–Render, la identidad de red para los límites de autenticación y los permisos efectivos de la instancia Supabase objetivo.

## Alcance e inventario

WSL Arch Linux, Node 24.22.3, npm 12.2.3, PostgreSQL 18.7 y Chromium headless mediante Playwright 1.65.2 ya presente. La rama yonier estaba limpia al iniciar y HEAD era 9d308a3, igual a la referencia local origin/yonier. Se revisaron el contrato V2.1, arquitectura, continuidad, integración ST01–ST09, editor unificado, esquema, migraciones, seguridad y runbook. Los fixtures usaron cuentas ficticias en clústeres desechables, con TLS en la conexión PostgreSQL. El fixture Angular comprueba que se conecta como el rol de aplicación separado del propietario.

| Categoría | Inicial | Añadidas | Total final | Aprobadas | Fallidas | Omitidas finales |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Backend unitario, traducción de errores y contratos de servicio | 42 | 21 | 63 | 63 | 0 | 0 |
| API HTTP con PostgreSQL, transporte y autorización | 165 | 26 | 191 | 191 | 0 | 0 |
| Angular, modelos, Demo, dobles HTTP e integración conectada | 117 | 58 | 175 | 175 | 0 | 0 |
| PostgreSQL directo, constraints, permisos y políticas | 25 | 27 | 52 | 52 | 0 | 0 |
| E2E navegador con Angular–NestJS–PostgreSQL | 0 | 26 | 26 | 26 | 0 | 0 |
| **Total único** | **349** | **158** | **507** | **507** | **0** | **0** |

El corte inicial ejecutó 42 unitarias de backend, 165 HTTP, 118 registros de Node test y 25 controles SQL. Node test incluye el contenedor A04–A13, que solamente agrupa diez casos hijos. Se descuenta el contenedor en ambos cortes. El SQL inicial cuenta 21 rechazos esperados y cuatro bloques de aserciones, cada bloque como una unidad. Los 27 controles añadidos tienen resultados identificables. Las pruebas conectadas ST04, ST05 y ST06, omitidas por defecto por carecer de fixture, se ejecutaron por separado. En la línea base pasaron ST05 y ST06. Al activar los tres grupos sobre una sola IP y fixture, ST04 recibió 429. Repitió aprobado sobre un fixture independiente; el lanzador final crea uno por grupo. En la regresión final, Node test reportó 176 registros y 173 aprobados con tres omisiones por defecto. Al descontar el contenedor y sumar las tres ejecuciones conectadas, Angular tiene 175 casos aprobados.

El inventario cuenta unidades ejecutables distintas por nivel de prueba. El recorrido SQL se repitió durante migración y restauración, y las compilaciones, la validación Postman y las mediciones quedan fuera del total. El validador Postman encontró 38 fichas, 18 escenarios y 40 pasos enlazados. La colección clasifica 24 operaciones disponibles, 6 externas y 8 pendientes. La conformidad HTTP de este corte procede de Supertest y los recorridos conectados. El navegador cubre una muestra funcional de las rutas y un recorrido responsive y de foco en Chromium.

## Matriz de trazabilidad

A equivale a ADMIN, M a MIEMBRO, O a OBSERVADOR, S a sesión propia y P a pública. Las rutas llevan el prefijo /api/v1. La columna HTTP referencia archivos de la suite que ejecutó el contrato, con casos positivos y denegaciones o validaciones según el dominio. Las pruebas añadidas en backend/test/release-http.e2e-spec.ts comprueban la aplicación de la política MIME por ruta, incluido EP-24, el preflight de EP-25 y el tratamiento de respuestas de API. La matriz histórica ampliada de clientes, reglas y casos específicos permanece en docs/integration/kan-33/09-integrated-acceptance.md y docs/integration/rest-traceability.md.

| Operación | Acceso | Evidencia HTTP de dominio | Evidencia de aplicación en este corte |
| --- | --- | --- | --- |
| EP-01 · `POST /auth/registro` | P | auth.e2e-spec.ts | Chromium · Registro |
| EP-02 · `POST /auth/login` | P | auth.e2e-spec.ts | Chromium · Ingreso |
| EP-03 · `POST /auth/logout` | S | auth.e2e-spec.ts | Chromium · Salida y revocación |
| EP-04 · `GET /usuarios/me` | S | users.e2e-spec.ts | Chromium · Apertura de perfil · ST04/05/06 conectado cuando aplica |
| EP-05 · `PATCH /usuarios/me` | S | users.e2e-spec.ts | Chromium · Edición de perfil · ST04/05/06 conectado cuando aplica |
| EP-06 · `PATCH /usuarios/me/password` | S | users.e2e-spec.ts | Cliente Angular con pruebas de servicio y dobles HTTP · ST04/05/06 conectado cuando aplica |
| EP-07 · `GET /tableros` | S | boards.e2e-spec.ts | Chromium · Inventario |
| EP-08 · `POST /tableros` | S | boards.e2e-spec.ts | Chromium · Alta de tablero · ST04/05/06 conectado cuando aplica |
| EP-09 · `PATCH /tableros/:boardId` | A | boards.e2e-spec.ts | Cliente Angular con pruebas de servicio y dobles HTTP |
| EP-10 · `PATCH /tableros/:boardId/archivo` | A | boards.e2e-spec.ts | Chromium · Archivo y restauración |
| EP-11 · `GET /tableros/:boardId/kanban` | A/M/O | boards.e2e-spec.ts | Chromium · Tablero, roles, filtro y reconciliación · ST04/05/06 conectado cuando aplica |
| EP-12 · `GET /tableros/:boardId/miembros` | A | members.e2e-spec.ts | Chromium · Padrón y verificación del retiro |
| EP-13 · `POST /tableros/:boardId/miembros` | A | members.e2e-spec.ts | Chromium · Alta de observador · ST04/05/06 conectado cuando aplica |
| EP-14 · `PATCH /tableros/:boardId/miembros/:userId` | A | members.e2e-spec.ts | Chromium · Cambio a miembro |
| EP-15 · `DELETE /tableros/:boardId/miembros/:userId` | A | members.e2e-spec.ts | Chromium · Retiro de miembro |
| EP-16 · `GET /tableros/:boardId/listas/archivadas` | A/M | lists.e2e-spec.ts | Cliente Angular con pruebas de servicio y dobles HTTP |
| EP-17 · `POST /tableros/:boardId/listas` | A | lists.e2e-spec.ts | Chromium · Alta de lista · ST04/05/06 conectado cuando aplica |
| EP-18 · `PATCH /listas/:listId` | A | lists.e2e-spec.ts | Cliente Angular con pruebas de servicio y dobles HTTP |
| EP-19 · `PATCH /listas/:listId/archivo` | A | lists.e2e-spec.ts | Cliente Angular con pruebas de servicio y dobles HTTP |
| EP-20 · `GET /tarjetas/:cardId` | A/M/O | cards.e2e-spec.ts | Chromium · Detalle y reapertura · ST04/05/06 conectado cuando aplica |
| EP-21 · `POST /listas/:listId/tarjetas` | A/M | cards.e2e-spec.ts | Chromium · Alta de tarjeta · ST04/05/06 conectado cuando aplica |
| EP-22 · `PATCH /tarjetas/:cardId` | A/M | cards.e2e-spec.ts | Chromium · Guardado explícito, persistencia y fallo parcial |
| EP-23 · `DELETE /tarjetas/:cardId` | A | cards.e2e-spec.ts | Cliente Angular con pruebas de servicio y dobles HTTP |
| EP-24 · `PATCH /tarjetas/:cardId/mover` | A | cards.e2e-spec.ts | Chromium · Movimiento entre listas con WIP · ST04/05/06 conectado cuando aplica |
| EP-25 · `PUT /tarjetas/:cardId/selectores` | A | selectors-labels.e2e-spec.ts | Chromium · Conflicto y reaplicación explícita · ST04/05/06 conectado cuando aplica |
| EP-26 · `POST /tableros/:boardId/etiquetas` | A | selectors-labels.e2e-spec.ts | Cliente Angular con pruebas de servicio y dobles HTTP · ST04/05/06 conectado cuando aplica |
| EP-27 · `PATCH /etiquetas/:labelId` | A | selectors-labels.e2e-spec.ts | Cliente Angular con pruebas de servicio y dobles HTTP · ST04/05/06 conectado cuando aplica |
| EP-28 · `DELETE /etiquetas/:labelId` | A | selectors-labels.e2e-spec.ts | Cliente Angular con pruebas de servicio y dobles HTTP · ST04/05/06 conectado cuando aplica |
| EP-29 · `POST /tarjetas/:cardId/checklist` | A | checklists-comments.e2e-spec.ts | Chromium · Alta en lote |
| EP-30 · `PATCH /checklists/:checklistId` | A | checklists-comments.e2e-spec.ts | Chromium · Renombrado |
| EP-31 · `DELETE /checklists/:checklistId` | A | checklists-comments.e2e-spec.ts | Chromium · Eliminación y cascada |
| EP-32 · `POST /checklists/:checklistId/items` | A | checklists-items-comments.e2e-spec.ts | Chromium · Ítem temporal |
| EP-33 · `PATCH /items/:itemId` | A | checklists-items-comments.e2e-spec.ts | Chromium · Edición de ítem |
| EP-34 · `PATCH /items/:itemId/estado` | A/M | checklists-items-comments.e2e-spec.ts | Chromium · Completar ítem |
| EP-35 · `DELETE /items/:itemId` | A | checklists-items-comments.e2e-spec.ts | Cliente Angular con pruebas de servicio y dobles HTTP |
| EP-36 · `POST /tarjetas/:cardId/comentarios` | A/M | checklists-items-comments.e2e-spec.ts | Chromium · Colaboración y relectura |
| EP-37 · `GET /tableros/:boardId/historial` | A | history.e2e-spec.ts | Chromium · Lectura bajo demanda |
| EP-38 · `GET /tableros/:boardId/metricas` | A | metrics.e2e-spec.ts | Chromium · Lectura bajo demanda |

## Editor y seguridad

| Superficie | Evidencia del corte | Alcance pendiente |
| --- | --- | --- |
| Edición local | Chromium confirmó título y descripción reactivos, sin escrituras hasta Guardar, Enter en título, retiro de comentarios pendientes y preservación del borrador al rechazar X. La regresión de servicio cubre no-op y navegación con respuesta tardía. | Aceptación en dispositivos físicos y otros motores. |
| Lote y borradores | Chromium confirmó creación con IDs temporales, edición y eliminación de checklist, comentarios escritos y añadidos, lentitud, doble envío y respuesta perdida después de persistir. La tarjeta se leyó de nuevo y conservó un único comentario. | El lote no ofrece atomicidad ni reanudación automática. |
| Conflictos y permisos | En Chromium móvil, una actualización de selectores concurrente produjo conflicto y volvió a Detalles para preparar y guardar la reaplicación. Fecha remota conservada. Se comprobaron ADMIN, MIEMBRO y OBSERVADOR. Chromium confirmó 403 al retirar permiso de escritura con una petición en vuelo. La suite de estado cubre cambio de tarjeta, tablero y sesión. | Falta aceptación transversal de permisos concurrentes en el entorno objetivo. |
| Identidad | Contrato de expiración, revocación, respuesta de errores y límites con PostgreSQL aislado. Chromium confirmó salida y revocación del Bearer. | Identidad de red y contadores efectivos detrás del proxy. |
| Autorización por tablero | Suites de dominio con roles, recursos ajenos o ausentes y comprobación de identidad/estado bajo bloqueo. | Repetición de la muestra por rol en vista previa autorizada. |
| Entrada y salida | Validación DTO, media, tamaño, preflight, reenvío If-Match en proxy de prueba y errores genéricos. El caso Chromium de comentario con comillas y marcas comprobó lectura literal sin nodos HTML generados. La revisión de repositorios verificó parámetros separados en las consultas inspeccionadas. | Los controles de tamaño y compresión deben acreditarse en el proxy final. |
| Privilegios y RLS | PostgreSQL comprobó ACL de sesiones, rol no propietario, historial de anexado y restricciones referenciales. En tests SQL, los roles de proveedor simulados usan NOBYPASSRLS y reciben grants por defecto antes del DDL. | Verificar permisos efectivos, roles especiales con BYPASSRLS, políticas y Data API mediante revisión autorizada del destino. |
| Credenciales y dependencias | Configuración local ignorada por Git, parámetros de conexión inyectados en los fixtures, escaneo puntual de archivos versionados por patrones de clave privada y URI de Supabase con credencial, y npm audit en ambos lockfiles sin avisos. | Revisar rotación y configuración de secretos del destino. La búsqueda puntual excluyó una exploración exhaustiva del historial. |

La selección de controles se orientó con WSTG 4.2 en autenticación, autorización, sesión, validación, gestión de errores, seguridad cliente y despliegue. [OWASP WSTG 4.2](https://owasp.org/www-project-web-security-testing-guide/v42/)

## Hallazgos y correcciones

| Severidad | Estado | Evidencia y acción |
| --- | --- | --- |
| P0 | Ninguno confirmado | El corte local no identificó un hallazgo crítico. |
| P1 | Corregido | Enter en el campo de título enviaba EP-22 sin activar Guardar cambios. El detalle usa controles reactivos sin formulario de envío implícito. El formulario de alta mantiene su acción de envío. Regresión roja en el build de base y aprobada tras corregirlo. |
| P1 | Corregido | EP-24 quedaba fuera de la clasificación de escrituras JSON de la capa HTTP. Se añadió movimiento al mismo validador que las demás escrituras de tarjeta. Regresión por tipo y charset, y verificación del límite ordinario. |
| P1 | Corregido | El editor global marcaba un conflicto de selectores como revisión genérica y solo daba salida cerrando el editor. Se reutilizó la reaplicación explícita cuando el lote todavía no confirmó ninguna operación. Los lotes ya parciales conservan el bloqueo y la copia para revisar, incluidos los valores de selectores. |
| P1 | Pendiente de destino | El limitador toma la dirección del socket y guarda contadores en memoria. Los casos combinados del fixture compartieron un origen y se observó 429. Debe validarse que clientes independientes no compartan un cupo detrás del ingreso real y que la identidad usada sea confiable en cada instancia. |
| P1 | Pendiente de destino | Vercel–Render requiere prueba de rutas SPA/API, límites por ruta, no-cache, headers, TLS y códigos de error. La prueba local usa un proxy propio y la política HTTP de NestJS. |
| P1 | Pendiente de destino | Confirmar grants, identidad efectiva, RLS y Data API en Supabase. El SQL del repositorio provisiona sesiones e historial y delega los demás permisos al entorno. El fixture aplicó permisos mínimos de ejecución para el conjunto de operaciones conectado. |
| P2 | Pendiente | EP-22 y las operaciones de checklist no ofrecen la precondición de EP-25. Cambios simultáneos sobre un mismo campo sin precondición pueden terminar con el último valor. La recuperación del editor dura mientras se conserva el diálogo y los cambios confirmados pueden ser parciales. Una solución atómica o con control de versión adicional requiere aprobar un cambio de contrato. |
| P2 | Pendiente | GET / comprueba disponibilidad HTTP; el chequeo de PostgreSQL ocurre durante arranque. Falta supervisión continua desde el destino y medir el pool bajo escalado. |
| P2 | Pendiente | Completar aceptación física, teclado y tecnología asistiva, otros navegadores, el empaquetado en el entorno de Render y los escenarios pendientes de ST09/Postman. |
| P3 | Pendiente | Una ruta ajena al catálogo bajo el prefijo API conserva 404 JSON y no-store con el formato de respaldo de NestJS. |

## Arquitectura y mantenibilidad

- La cadena guard, controlador, servicio y transacción separa la autenticación, el contrato HTTP y el almacenamiento. BoardTransactions revalida la sesión y el rol, obtiene los bloqueos de tablero y distingue el resultado incierto de COMMIT de los errores que admite reintentar. Los eventos de dominio se escriben en la transacción de la mutación. Las suites ejercitaron conflictos de WIP, escritura concurrente y rollback del evento en PostgreSQL aislado.
- Angular mantiene borradores separados de las proyecciones del servidor. BoardRead cancela las lecturas al cambiar de ámbito y el lote verifica el ámbito entre operaciones. Las pruebas confirmaron el descarte de respuestas obsoletas y el bloqueo del reenvío automático con estado incierto.
- La ruta principal de selectores ahora pasa por guardar el lote. Quedó el método de guardado anterior de SelectorEditor, ejercitado por pruebas de servicio y sin un botón asociado en la plantilla actual. Su eventual retiro requiere consolidar la cobertura del flujo de conflicto. Se conserva para evitar una refactorización ajena a la corrección.
- Backend y frontend pasaron TypeScript, NestJS pasó lint y Angular pasó la compilación de plantillas. La auditoría no encontró una fuga reproducible en los recorridos medidos. Queda medir retención y capacidad con sesiones prolongadas y tráfico representativo.

## Cobertura y rendimiento observado

| Alcance | Líneas | Ramas | Funciones |
| --- | ---: | ---: | ---: |
| Backend unitario, TypeScript productivo de src | 30,25 % | 40,34 % | 24,00 % |
| Backend HTTP con PostgreSQL, TypeScript productivo de src | 95,98 % | 87,37 % | 99,25 % |
| Frontend Node V8, módulos cargados de src/app, sin navegador | 89,48 % | 80,11 % | 92,03 % |

Los porcentajes de backend se midieron por separado y no se suman. La cobertura por Node de Angular acredita código cargado por la suite. Se midieron 100 % de líneas para card-draft.ts y 92,99 % para kanban-state.ts en dicha ejecución. Las plantillas y el navegador se verificaron por resultados funcionales, fuera de esa instrumentación.

Las instalaciones limpias con los lockfiles pasaron. La instalación Angular con npm 12 informó scripts bloqueados de cuatro dependencias opcionales y los builds de producción terminaron. El frontend declara npm 11.21.3 en packageManager. Conviene fijar y confirmar en CI el runtime elegido. Sharp 0.35.6 cargó libvips 8.18.8 y procesó PNG en una instalación backend de producción x64 con npm ci --omit=dev. El chequeo local de Sharp cubre el binario instalado en Arch Linux.

| Medición local | Observación |
| --- | --- |
| Build limpio Angular Demo | 352,03 kB inicial sin comprimir y 91,99 kB estimados de transferencia. 4,285 s. |
| Build limpio Angular REST | 352,03 kB inicial sin comprimir y 91,91 kB estimados de transferencia. 4,050 s. |
| Filtro de 100, 500, 1000 y 5000 tarjetas | Medianas de 0,1196, 0,2891, 0,6713 y 2,5690 ms por operación. Para 5000, rango de 2,5243 a 3,3973 ms. Medición Node con 150 calentamientos, siete muestras y 250 iteraciones por muestra. |
| Métricas locales de 5000 tarjetas | Mediana 0,0602 ms por operación, rango de 0,0542 a 0,0737 ms bajo las mismas condiciones. |
| Editor unificado en Chromium | 119,4 ms para una escritura de texto y 224,0 ms para cinco escrituras del lote de checklist y comentarios. En ambas muestras se observó una lectura del tablero y otra del detalle tras el lote. |
| PostgreSQL EP-37 | Consulta de historial con 2003 eventos del tablero, 0,551 ms de ejecución en EXPLAIN ANALYZE. Eligió recorrido secuencial y sort. |
| PostgreSQL EP-38 | Agregación con unas 1000 tarjetas activas del tablero, 0,351 ms de ejecución en EXPLAIN ANALYZE. Eligió recorridos secuenciales en este fixture. |

El benchmark usó WSL en Intel Core i5-12450HX con 12 CPU lógicas visibles, navegador y servicios por loopback, sin red WAN. Las cifras de editor son muestras de principio a fin y las de SQL excluyen red y serialización HTTP. El snapshot Kanban agrupa lecturas de catálogo y tarjetas por tablero con consultas de tamaño fijo en número. Historial crece con los eventos y se lee íntegro; evaluar plan y memoria con cardinalidades representativas del destino. No hay evidencia de saturación ni de una latencia objetivo en el entorno desplegado.

## Comandos reproducibles

Ejecutar desde la raíz en Arch Linux. Las suites mutantes deben continuar usando exclusivamente sus fixtures aislados. Los grupos de navegador requieren señalar la ruta absoluta del módulo Playwright existente. Si las bibliotecas de Chromium están en una ruta local, añadir dicha ruta al entorno del proceso de navegador.

~~~bash
(cd backend && npm ci && npm run build && npm run lint)
(cd backend && ./node_modules/.bin/tsc --noEmit --incremental false)
(cd backend && npm run test:cov -- --coverage.include='src/**/*.ts' --coverage.exclude='**/*.spec.ts' --coverage.reportsDirectory=coverage/unit)
CI=1 NO_COLOR=1 bash backend/test/run-auth-local.sh --coverage
bash backend/test/run-auth-local.sh --sql
bash backend/test/run-auth-local.sh --upgrade
bash backend/test/run-auth-local.sh --restore
bash backend/test/run-auth-local.sh --benchmark
node backend/test/validate-postman.mjs
(cd backend && npm audit --json)

(cd frontend && npm ci && ./node_modules/.bin/tsc --noEmit --incremental false -p tsconfig.app.json)
(cd frontend && npm run build -- --configuration production --output-path dist/audit-demo)
(cd frontend && npm run build -- --configuration production,rest --output-path dist/audit-rest)
(cd frontend && node --experimental-test-coverage '--test-coverage-include=**/src/app/**' \
  --import ./tests/audit/load-typescript.mjs --test ./tests/audit/*.test.ts)
bash frontend/tests/integration/run-release-local.sh --connected
KAN33_PLAYWRIGHT_MODULE=/ruta/absoluta/a/playwright/index.js \
  bash frontend/tests/integration/run-release-local.sh --browser
(cd frontend && node --import ./tests/audit/load-typescript.mjs tests/audit/benchmark-v2.ts)
(cd frontend && npm audit --json)
git diff --check
git status --short --branch
~~~

## Lista de comprobación previa a publicación

- [x] Regresión local del contrato, la aplicación y los recorridos prioritarios.
- [x] Builds de ambos modos y API, instalación reproducible y Sharp local.
- [x] Actualización M01/M02 desde ac3053c en clúster aislado. Se conservaron los 48 registros de la base histórica y la huella del historial.
- [x] Respaldo y restauración local de fixtures con pg_dump y pg_restore, huella de datos y validación del esquema restaurado.
- [ ] Validar proxy HTTPS, rutas profundas SPA, paso de headers y límites efectivos en la arquitectura de destino.
- [ ] Validar limitación de autenticación, observabilidad y comportamiento ante pérdida de PostgreSQL en destino.
- [ ] Confirmar rol, permisos, RLS, Data API, TLS, capacidad y tiempos del pool de Supabase.
- [ ] Acordar RPO/RTO y ensayar promoción y reversión de ambos artefactos y recuperación de datos en una vista previa con aislamiento.
- [ ] Completar accesibilidad formal y compatibilidad acordada.

Los cambios permanecen en la rama local yonier sobre 9d308a3. La auditoría no efectuó commit, push, merge, despliegue ni intervención en Jira o Supabase.

## Archivos de esta entrega

| Superficie | Archivos desde la raíz |
| --- | --- |
| API y ejecución | backend/src/http.ts, backend/src/auth/auth-http.spec.ts, backend/test/release-http.e2e-spec.ts, backend/test/run-auth-local.sh |
| Editor Angular | frontend/src/app/features/kanban/board-context.html, frontend/src/app/features/kanban/board-context.ts, frontend/src/app/features/kanban/rest/card-save.ts, frontend/src/app/features/kanban/rest/kanban-state.ts, frontend/src/app/features/kanban/rest/selector-editor.ts |
| Regresiones Angular y navegador | frontend/tests/audit/api-error.test.ts, frontend/tests/audit/card-draft.test.ts, frontend/tests/audit/rest-kanban.test.ts, frontend/tests/integration/card-editor-browser.test.mjs, frontend/tests/integration/run-auth-rest-local.sh, frontend/tests/integration/run-release-local.sh |
| PostgreSQL local | database/benchmark-release.sql, database/tests-release.sql |
| Documentación | docs/CHANGELOG.md, docs/HANDOFF.md, docs/PROJECT_STATUS.md, docs/ROADMAP.md, docs/deployment/release.md, docs/integration/kan-33/10-unified-card-editor.md, docs/testing/auditoria-produccion-2026-12-11.md |
