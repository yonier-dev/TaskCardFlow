# Pruebas automatizadas y cobertura

La suite utiliza Node Test, esbuild resuelto por Angular y V8 con mapas de origen. Desde `frontend/`, ejecute `node tests/audit/run.mjs --coverage`. El ejecutor carga módulos individualmente. El caso A02 valida el [inventario de Figma](../../frontend/design/figma-frames.json), el recurso de marca y la fuente local. A04–A13 comparten un escenario con cuentas y datos ficticios.

| Ejecución | Aprobadas | Fallidas al cierre |
| --- | ---: | ---: |
| V1.0 | 16 | 0 |
| Base con métricas | 17 | 0 |
| V2.0 | 19 | 0 |

Cada conteo incluye el caso contenedor. Los resultados corresponden a ejecuciones distintas. M01 verifica exactitud y proporciones de métricas, archivo, permisos y ausencia de efectos secundarios. V2-01 y V2-02 son regresiones de solicitudes de acceso obsoletas; ambas fallaron antes de corregir V2-H01 y pasaron después.

## Autenticación REST de KAN-33

Desde `frontend/`, ejecutar `node --enable-source-maps --import ./tests/audit/load-typescript.mjs --test ./tests/audit/rest-auth.test.ts`. La suite REST aporta 12 casos independientes a las 19 pruebas de la auditoría existente. Ejecuta el servicio de sesión, los guards, los formularios y el interceptor con respuestas HTTP controladas. El recorrido en navegador se realizó por separado con CORS real y PostgreSQL aislado. [Casos, resultados y reproducción](../../integration/kan-33/01-http-authentication.md)

## Tableros y miembros REST de KAN-33

Desde `frontend/`, `node --enable-source-maps --import ./tests/audit/load-typescript.mjs --test ./tests/audit/*.test.ts` incluyó 39 pruebas al cierre de ST-02. ST-02 añade ocho casos de adaptadores, transporte, roles, cancelación, cambios de sesión y reconciliación. El recorrido con NestJS y PostgreSQL aislado se ejecutó por separado. [Evidencia y reproducción de ST-02](../../integration/kan-33/02-boards-members.md)

## Listas, tarjetas y Kanban REST de KAN-33

La suite completa tiene 47 pruebas. ST-03 añadió ocho de DTO, rutas, WIP, permisos, PATCH parcial, retiro 204 y validez de respuestas por ámbito. El navegador verificó por separado el último cupo concurrente y la liberación de capacidad contra PostgreSQL aislado. [Evidencia y reproducción](../../integration/kan-33/03-lists-cards-kanban.md)

## Casos base

| ID · Jira | Tipo | Precondición y operación | Resultado esperado y observado | Estado |
| --- | --- | --- | --- | --- |
| A01 · 21 | Estática | Comparar manifest, lock y resolución | Dependencias directas concordantes | APROBADA |
| A02 · 22 | Estática | Validar inventario y recursos del proyecto | 44 variantes y un frame auxiliar, IDs únicos, SVG y WOFF2 locales | APROBADA |
| A03 · 23 | Servicio | Registrar correos inválidos, nombres blancos/largos y contraseña vacía | Rechazo sin crear cuenta. La base aceptaba las cuatro entradas | APROBADA |
| A04 · 23 | Integración | Registrar, repetir alta concurrente y alternar inicio y cierre | Una sola alta, rechazo de credenciales inválidas y cierre de sesión | APROBADA |
| A05 · 24 | Integración | Crear, renombrar, archivar y restaurar tablero | Nombres inválidos e IDs inexistentes rechazados. Acceso tras restaurar | APROBADA |
| A06 · 25 | Integración | Incorporar usuarios, cambiar roles, duplicar alta y retirar creador | Duplicados y usuario ausente rechazados. Creador protegido | APROBADA |
| A07 · 26 | Integración | Editar identidad, probar correo duplicado/inválido y cambiar contraseña | ID y roles estables. Inicio con contraseña actualizada | APROBADA |
| A08 · 27 | Integración | Crear tres listas y probar límites inválidos | WIP cero/negativo/fraccionario/fuera de rango rechazado. Lista vacía y aislamiento | APROBADA |
| A09 · 28 | Integración | Crear y editar tarjetas, introducir título vacío/largo | Validación y posición conservada | APROBADA |
| A10 · 30–31 | Integración | Asociar responsables y etiquetas, duplicados, IDs foráneos, fechas, checklist y comentarios | Se validan relaciones y fecha. Progreso y autor correctos | APROBADA |
| A11 · 29, 32 | Integración | Mover, reordenar, filtrar y reducir/llenar WIP | Sin pérdida ni duplicados. WIP completo, rechazo de destinos archivados o ajenos | APROBADA |
| A12 · 25, 28, 31–32 | Integración | Usar tres sesiones, probar mutaciones directas y retirar miembro asignado | Roles limitados, tablero ajeno oculto y asignación retirada | APROBADA |
| A13 · 31–32 | Integración | Eliminar etiqueta asociada y retirar tarjeta | Relaciones depuradas, autor y orden correctos, historial conservado y aislado | APROBADA |
| A14 · 32 | Rendimiento | Filtrar 100, 500 y 1000 tarjetas sintéticas | Conteos correctos. Valores en [rendimiento](performance.md) | APROBADA |
| A15 · 22 | Estática | Calcular luminancia de borde y fondos a partir de CSS | Contraste de al menos 3:1 y uso del token en campos | APROBADA |

## Cobertura de módulos cargados

| Alcance cargado | Líneas | Ramas | Funciones |
| --- | ---: | ---: | ---: |
| V1.0 | 94,44 % | 81,94 % | 95,35 % |
| Base inmediata con métricas | 94,31 % | 83,77 % | 95,58 % |
| V2.0 | 94,33 % | 83,81 % | 95,58 % |
| auth.mock | 97,93 % | 95,92 % | 100 % |
| card-search | 81,08 % | 84,21 % | 85,71 % |
| board-metrics (modelo puro) | 83,33 % | 90,91 % | 100 % |
| board-metrics.mock | 94,12 % | 100 % | 100 % |

V8 informa los módulos ejecutados por la suite. Componentes de interfaz, plantillas y estilos quedan fuera de ese porcentaje. No hay un objetivo de pruebas de componentes Angular configurado. Consulte [validación funcional](functional-validation.md) y [responsive y accesibilidad](responsive-accessibility.md) para los recorridos de navegador.

### Referencia histórica por archivo · V1.0

| Archivo | Líneas | Ramas | Funciones |
| --- | ---: | ---: | ---: |
| card-search.ts | 81,08 % | 84,21 % | 85,71 % |
| auth.mock.ts | 97,89 % | 95,83 % | 100 % |
| boards.mock.ts | 90,17 % | 73,33 % | 96,77 % |
| card-activity.mock.ts | 87,50 % | 75,51 % | 88,00 % |
| cards.mock.ts | 99,63 % | 81,76 % | 96,36 % |
| history.mock.ts | 94,12 % | 75,00 % | 100 % |
| labels.mock.ts | 81,03 % | 68,75 % | 90,91 % |
| lists.mock.ts | 98,97 % | 89,80 % | 100 % |
| Modelos cargados: board-list, board, card-collaboration y card | 100 % | 100 % | 100 % |
| **Agregado de los módulos cargados** | **94,44 %** | **81,94 %** | **95,35 %** |
