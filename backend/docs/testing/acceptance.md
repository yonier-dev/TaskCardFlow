# Pruebas y definición de evidencia

| Nivel | Confirmación requerida |
| --- | --- |
| Base actual | Typecheck NestJS, unitario raíz, smoke HTTP con AppModule y DB sustituida. Angular suite de mocks/typecheck. Conexión verdadera confirmada por separado en READ ONLY. |
| Unidad | Validar DTO, mapeo, roles, errores, WIP/orden y generación de evento por módulo. |
| SQL aislado | Aplicar base/fixtures en copia nueva, ensayar [M01/M02](../../../database/migrations/README.md) y ejecutar tests.sql y verify.sql. Verificar roles, datos legados, constraints y cascadas. |
| HTTP aislado | Vitest/Supertest, cada ficha de V2.1 y 46 unidades servidor. Incluir pruebas negativas y respuestas sin cuerpo. |
| Concurrencia/seguridad | Dos clientes: último cupo, login/rotación, checklist único, selectores If-Match, caída de evento y revocación. Probar rol ajeno y mínimo privilegio. |
| Angular | Recorridos A/M/O, foto, autoancla, borrador obsoleto, pérdida de rol, filtros/WIP, logout y respuestas tardías. |

Usar npm test para unitarios. npm run test:e2e únicamente cuando el destino sea inequívocamente aislado. [E2E actual](../../test/app.e2e-spec.ts) inicializa AppModule y el pool que figure en el entorno. Esta evaluación no ejecutó suites de escritura conectadas al Supabase compartido. Los smoke actuales no acreditan rutas de dominio.

En cada PR adjuntar caso de ficha, comando, resultado y condiciones del entorno. Requerir pruebas de aislamiento y migraciones aprobadas antes de la entrega. [KAN-49](../jira/KAN-49.md) · [SQL de pruebas](../../../database/tests.sql) · [Aceptación por endpoint](../api-contract.md)

KAN-37 añade verificación de sesión, revocación, expiración, privilegios, snapshot, y ensayo de conservación exacta al migrar. La equivalencia dinámica se confirmó en PostgreSQL 18.7 aislado, con 21 rechazos esperados por cada camino (instalación y actualización). La prueba local no reemplaza la verificación posterior del despliegue. No ejecutar estas pruebas de escritura contra Supabase compartido.

## Verificación de KAN-39

Pruebas HTTP con PostgreSQL 18.7 local temporal, TLS verificado y fixture
instalado desde schema.sql. La suite usa el usuario inicial del clúster
aislado; la comprobación de grants remotos corresponde a KAN-37.

| Evidencia | Prueba |
| --- | --- |
| A05 | Inventario, alta vacía, autorización A/M/O, aislamiento, renombrado, archivo y restauración. Fallos inducidos de membresía, FK diferida e historial verifican rollback real. |
| A11/A12 | Kanban vacío y poblado, listas vacías, catálogo completo, campos Person, orden, selectores, exclusión de archivadas/retiradas y ocupación de listas activas. |
| M01 y concurrencia de §6 | Archivo simultáneo, restauración con lista sobreocupada, pérdida de membresía durante la espera, cierre de sesión mientras hay una escritura e instantánea coherente frente a un commit concurrente. |

Ejecutar bash backend/test/run-auth-local.sh desde la raíz. Incluye KAN-38,
KAN-39 y el smoke del backend. La [suite de tableros](../../test/boards.e2e-spec.ts)
complementa los [unitarios de DTO, proyección y autorización](../../src/boards/boards.spec.ts)
y los [unitarios de transacción](../../src/common/board-transactions.spec.ts).

Resultado final: 12 unitarios y 23 HTTP aprobados, incluida la regresión de KAN-38.

## Verificación de KAN-40

| Evidencia | Cobertura |
| --- | --- |
| A06 | DTO Member exacto, orden, alta de los tres roles, normalización, validación, duplicado concurrente, protección del creador, no-op, auto-degradación, auto-retiro y distinción de IDs. |
| A10 | Cascada de asignaciones, timestamps de tarjetas activas, archivadas y retiradas, revisión de selectores y conservación de comentarios e historial. |
| A12 | Permisos A/M/O, aislamiento, rol vigente, pérdida de membresía, tablero archivado y privacidad de Person. |
| Sección 6 de REST V2.1 | Rollback de alta, rol y baja tras un fallo real de CHECK en historial. Revocación y degradación durante la espera del bloqueo del tablero. |

El [runner HTTP](../../test/run-auth-local.sh) descubre la
[suite de miembros](../../test/members.e2e-spec.ts) junto con KAN-38 y KAN-39.
Se usa PostgreSQL 18.7 temporal y TLS local. Los [unitarios](../../src/members/members.spec.ts)
cubren la validación de correo, rol, campos y UUID.

Resultado final: 14 pruebas unitarias y 32 HTTP aprobadas. KAN-40 aporta
2 unitarias y 9 HTTP. TypeScript y build NestJS finalizan correctamente.
Lint informa una advertencia preexistente en DatabaseService.

## Verificación de KAN-42

| Evidencia | Cobertura |
| --- | --- |
| A08 | Roles, aislamiento, lectura de archivadas, WIP y DTO estrictos, altas concurrentes, POSITION_LIMIT, PATCH disperso y no-op. |
| A11/A12 | Ocupación al límite y por encima, conteo activo y resguardo del alcance del tablero. |
| M01 y sección 6 de REST V2.1 | Archivo concurrente, restauración sobreocupada, conservación de filas y vínculos, rollback por evento y pérdida de rol durante la espera del bloqueo. |

El [runner local](../../test/run-auth-local.sh) ejecuta la
[suite HTTP de listas](../../test/lists.e2e-spec.ts) con PostgreSQL 18.7 y TLS
temporal, junto con las regresiones de autenticación, tableros y miembros.
Las tarjetas usadas para verificar WIP y conservación se crean con SQL
parametrizado en el fixture. Las pruebas de admisión corresponden a
KAN-43 y KAN-44. Los [unitarios](../../src/lists/lists.spec.ts) verifican los
límites y la distinción entre omisión y null.

Resultado final: 16 pruebas unitarias y 39 HTTP aprobadas. KAN-42 aporta
2 unitarias y 7 HTTP. TypeScript y build NestJS finalizan correctamente.
Lint informa una advertencia preexistente en DatabaseService.

## Verificación de KAN-43

| Evidencia | Cobertura |
| --- | --- |
| A09/A10/A12 | Detalle A/M/O, checklist y comentarios ordenados, autor retirado, privacidad, DTO Card, permisos, PATCH disperso y revisión de selectores estable. |
| A09/A11 | WIP lleno y sobreocupado, posiciones archivadas y retiradas, POSITION_LIMIT y dos conexiones por el último cupo. |
| A13 y sección 6 de REST V2.1 | Retiro concurrente e idempotente, conservación de fila y vínculos, liberación de capacidad, rollback por fallo de historial y pérdida de rol concurrente. |

El [runner local](../../test/run-auth-local.sh) ejecuta la
[suite HTTP de tarjetas](../../test/cards.e2e-spec.ts) y las regresiones de
autenticación, tableros, miembros y listas contra PostgreSQL temporal con TLS.
Las pruebas crean checklist, comentarios, etiquetas y asignaciones mediante
fixtures SQL parametrizados, con datos acotados a los tableros de la suite.
Los [unitarios](../../src/cards/cards.spec.ts) cubren validación y
normalización del texto.

Resultado final: 18 pruebas unitarias y 48 HTTP aprobadas, incluidas
2 unitarias y 9 HTTP nuevas. El registro del último cupo produjo un 201
y un 409 WIP_FULL entre dos conexiones que esperaban el mismo bloqueo.
TypeScript y build finalizaron correctamente. Lint dejó la advertencia
preexistente de DatabaseService.

## Verificación de KAN-45

| Evidencia | Cobertura |
| --- | --- |
| A10 | Reemplazo total de selectores, fechas de calendario, IDs de membresía, catálogo CRUD, normalización, parches dispersos y operaciones sin cambios. |
| A10/A12 | Roles A/M/O, aislamiento de tableros, recursos archivados o retirados, revisión ausente o inválida, dos administradores con la misma revisión y pérdida de rol o membresía durante el bloqueo. |
| A10/A13 | Borrado de etiquetas con vínculos activos, archivados y retirados, revisión derivada, timestamps, conservación de checklist y rollback de los cuatro endpoints ante un CHECK de historial. |

Ejecutar `bash backend/test/run-auth-local.sh` desde la raíz. La
[suite HTTP](../../test/selectors-labels.e2e-spec.ts) usa datos propios por
tablero en PostgreSQL temporal con TLS local. Las regresiones de KAN-38,
KAN-39, KAN-40, KAN-42 y KAN-43 corren en la misma ejecución. Los unitarios
de [selectores](../../src/cards/selectors.spec.ts) y
[etiquetas](../../src/labels/labels.spec.ts) verifican DTO y normalización.

## Verificación de KAN-47

| Evidencia | Cobertura |
| --- | --- |
| A12/A13 | Sesión ausente, inválida o revocada, roles A/M/O, ajeno e inexistente, archivo, respuesta vacía, orden y desempate, aislamiento entre tableros. |
| A13 y F64 | Nombres históricos y null legado, tarjeta retirada, lista archivada, antiguo integrante, DTO exacto, códigos de acción, privacidad y eventos únicos ante cascadas. |
| A05/A06/A08/A09/A10 | Evidencia de no-op y rollback reutilizada de las suites de tableros, miembros, listas, tarjetas y selectores/etiquetas. La suite de tableros incluye fallos de historial durante archivo y restauración. |
| A11/A12 | Datos de búsqueda y filtros para A/M/O y ocupación WIP del conjunto activo completo. |
| A13 y §9 | SELECT e INSERT permitidos bajo `taskcardflow_app` sin privilegios de propietario. UPDATE, DELETE y TRUNCATE rechazados con `42501`. |

Ejecutar `bash backend/test/run-auth-local.sh` desde la raíz. La
[suite de historial](../../test/history.e2e-spec.ts) usa datos propios por
tablero en PostgreSQL 18.7 temporal con TLS local. El
[unitario](../../src/boards/board-activity.spec.ts) verifica la proyección
exacta y la serialización UTC. Para simular una fila anterior a M02, el
fixture local restaura el CHECK original en la misma transacción que
inserta el evento legado.

Resultado final. 24 pruebas unitarias y 62 casos HTTP/integración
aprobados, incluidos 1 unitario y 6 casos nuevos de KAN-47. TypeScript,
build y diff check aprobados. Lint mantiene una advertencia previa en
DatabaseService.

## Verificación de KAN-50

| Evidencia | Cobertura |
| --- | --- |
| M01 | DTO exacto, tablero sin listas, filas vacías, proporciones con divisor cero y con distintos conteos, orden por posición, aislamiento, exclusión de tarjetas retiradas o archivadas, archivo y restauración de listas. |
| A12 | ADMIN autorizado, roles MIEMBRO y OBSERVADOR denegados, 404 equivalente para tableros ajenos e inexistentes, archivo, sesión ausente, inválida o revocada y validación de la solicitud. |
| Sección 6 de REST V2.1 | Lectura coherente ante un commit concurrente, conservación de versiones de filas y de eventos, y métricas independientes de un filtro local. |

Ejecutar `bash backend/test/run-auth-local.sh` desde la raíz. La
[suite HTTP](../../test/metrics.e2e-spec.ts) usa PostgreSQL 18.7 temporal,
loopback y TLS. Las pruebas usan tableros propios y el guard de aislamiento
del ejecutor local. Las [pruebas unitarias](../../src/metrics/metrics.spec.ts)
verifican el cálculo de la proyección.

La ejecución final aprobó 26 pruebas unitarias y 66 pruebas HTTP e
integración, con 2 unitarias y 4 de integración nuevas. TypeScript, build
y git diff --check finalizaron correctamente. Lint informó una advertencia
preexistente en DatabaseService y cero errores.

## Verificación de KAN-41

| Evidencia | Cobertura |
| --- | --- |
| A04/A07 | Perfil propio exacto, 401 sin sesión o con sesión revocada, `Cache-Control: no-store`, cuerpo y consulta rechazados. |
| A07 | PATCH disperso de nombre y foto, omisión frente a `photo: null`, foto canónica y sesiones conservadas; cambio de correo con reautenticación y revocación solo de las demás sesiones. |
| A07 | 400 por DTO inválido, confirmación distinta y credencial sobrante; 403 sin revocar la sesión; 409 por correo duplicado. |
| A07 | Cambio de contraseña 204 sin cuerpo, revocación de todas las sesiones, rechazo del login anterior y aceptación del nuevo. |
| Sección 3 | JPEG, PNG y WebP estáticos, base64 canónico, MIME coincidente, animación y truncamiento rechazados, 3 MiB solo en EP-05, 256 KiB en el resto, 413 y 415. |
| Sección 6 | Referencia de correo/hash revalidada bajo `FOR NO KEY UPDATE`; una credencial que cambia entre la verificación y el lock se rechaza sin escritura. |

La [suite HTTP](../../test/users.e2e-spec.ts) usa datos propios y el
[runner](../../test/run-auth-local.sh) aprovisiona PostgreSQL temporal, TLS y
el esquema. Los [unitarios](../../src/users/users.spec.ts) cubren formatos,
límites, dimensiones y DTO. La ejecución se realizó sobre un clúster
PostgreSQL 17.9 temporal en Windows nativo, equivalente al runner de
Linux/WSL, con base `kan38_isolated` y TLS local.

Resultado final: 40 pruebas unitarias y 130 HTTP/integración aprobadas,
incluidas 9 unitarias y 8 HTTP nuevas. TypeScript, build NestJS, lint y
`git diff --check` finalizan correctamente.

## Validación integrada de KAN-48

El [bloque B](../integration/kan-48/08-integrated-validation.md) registra la ejecución aislada de 19 unitarias y 81 HTTP/integración, incluida una prueba transversal de cambios de rol, restauración, revocación y WIP. La [colección REST](../integration/postman/README.md) ofrece un recorrido separado para las operaciones disponibles.
