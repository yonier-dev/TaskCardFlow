# Decisiones y validaciones pendientes

Este registro concentra las decisiones de negocio, acuerdos técnicos y verificaciones que todavía requieren trabajo. El [resultado consolidado de auditoría](../archive/frontend-audit/index.md) delimita la evidencia disponible.

## Decisiones de negocio

| Tema | Estado y motivo | Impacto y dependencia | Criterio de resolución |
| --- | --- | --- | --- |
| Permisos definitivos | Provisional. La matriz actual permite a MIEMBRO crear y editar tarjetas, completar ítems y comentar. Movimiento, gestión estructural, historial y métricas se reservan a ADMIN. Las combinaciones de filtros usan OR dentro de categoría y AND entre categorías. | Afecta controles y autorización de la API. Depende de acordar una matriz de operaciones y alcance. | Aprobar la matriz, la visibilidad de actividad y métricas y la semántica de filtros. Verificar casos positivos y negativos por rol. |
| Adaptación de métricas | Pendiente de integración. SQL V2.0 ya admite TODO, IN_PROGRESS, DONE o NULL. | Angular aún carece de selector semántico y califica los dos indicadores como no disponibles. | Acordar el flujo de edición de categoría y mostrar los conteos persistidos y las tarjetas sin clasificación. |
| Concurrencia WIP | Protocolo definido, pendiente de implementación y prueba en conexiones independientes. | Todas las operaciones que cambian ocupación necesitan compartir el mecanismo de bloqueo. | Aplicar la estrategia del modelo vigente y probar altas, traslados y restauraciones simultáneas. |
| Retención y borrado físico | El retiro lógico de tarjeta conserva relaciones e historial en V2.0. La política de eliminación física y retención sigue abierta. | RF-05 y CU-16 prevén eliminación y RN-05 exige historial inmutable. Las FK impiden borrar tarjetas con referencias. | Acordar plazos, minimización y conservación del historial antes de habilitar cualquier borrado físico. |
| DTO de fechas y prioridad | El esquema define DATE y BAJA/MEDIA/ALTA opcionales. La adaptación se realizará al integrar. | Angular usa medianoche UTC y valores de presentación Baja/Media/Alta. | Verificar serialización YYYY-MM-DD, mapeo de prioridad y tratamiento de «hoy» según zona acordada. |

## Integración técnica

| Tema | Estado y motivo | Impacto y dependencia | Criterio de resolución |
| --- | --- | --- | --- |
| Contrato y operaciones asíncronas | Pendiente. Los mocks devuelven datos o resultados directos en la mayoría de los flujos. | Cambia formularios, estados de carga, recuperación de errores y ritmo de actualización. | Definir DTO, errores, cancelación, reintentos, conflictos y transiciones de interfaz. |
| Sesión real y permisos de servidor | Pendiente. La identidad, sesión y comprobaciones actuales se ejecutan en memoria. | Depende de credenciales, sesiones, guards y validación de permisos en NestJS. | Probar login, expiración, revocación y acceso ajeno con el servidor. |
| Persistencia e integridad | Pendiente. El frontend funciona sin PostgreSQL y los scripts se estudiaron estáticamente para la guía. | Depende de ejecutar el esquema y las operaciones contra una instancia de prueba. | Validar claves, transacciones, concurrencia, scripts y recuperación de fallos parciales. |

## Validaciones pendientes

| ID | Estado y motivo | Impacto y dependencia | Criterio de resolución |
| --- | --- | --- | --- |
| P01 | Verificación parcial. Instalación limpia aprobada en Linux sobre WSL 2 con scripts desactivados. Compatibilidad nativa por verificar. | Depende de entornos Windows y macOS y de contrastar npm declarado con npm verificado. | Instalar desde el lock, compilar, arrancar y ejecutar la suite en ambas plataformas. |
| P02 | No ejecutada en el ciclo V2.0 de interfaz. Falta evidencia reproducible de fotografía y confirmación de contraseña. | Requiere navegador y archivos ficticios JPEG, PNG, WebP, texto y un archivo superior a 2 MiB. | Probar vista previa, rechazo, cambio, cancelación y confirmación distinta sin cambiar la credencial anterior. |
| P03 | No ejecutada para Escape durante arrastre sostenido ni entrada táctil emulada. | Depende de una interacción de puntero o tacto controlada. | Mantener el arrastre, pulsar Escape y soltar. Verificar posición e indicadores. Repetir con alternativa táctil y listas llenas. |
| P04 | Parcial. Hay comprobaciones puntuales de teclado, foco y contraste. Zoom real y recorrido exhaustivo quedan por verificar. | Depende de revisión manual de rutas y diálogos en navegador. | Recorrer con Tab, Shift+Tab, Enter y Escape a 100, 125, 150 y 200 %, y comprobar foco, límites y retorno. |
| P04-L | Bloqueada en la auditoría por falta de lector de pantalla disponible. | Requiere un lector de pantalla apto para la plataforma. | Verificar encabezados, nombres, errores, diálogos y lectura de conteos y estados de las gráficas. |
| P05 | Bloqueada en la auditoría por falta de Lighthouse. | Requiere servir el build de producción y disponer de Lighthouse. | Ejecutar perfiles móvil y escritorio y registrar versión, configuración y resultados. |
| P06 | No ejecutada para renderizado y memoria a gran escala. | Los microbenchmarks disponibles miden algoritmos fuera del navegador. | Renderizar tableros grandes y medir tiempo, latencia de interacción y memoria. |
| V-UX | Comparación visual parcial. Algunas variantes tienen evidencia geométrica o documental. | Afecta la revisión de todos los estados, resoluciones y contrastes. | Completar las comparaciones de las variantes y repetir los recorridos indicados en [responsive y accesibilidad](../archive/frontend-audit/responsive-accessibility.md). |

## Mantenimiento

| ID | Estado y motivo | Impacto y dependencia | Criterio de resolución |
| --- | --- | --- | --- |
| H03 | Bajo y abierto. npm 11.21.3 está declarado y npm 12.2.3 fue verificado. | Reproducibilidad entre entornos y scripts de dependencias. | Acordar la versión de referencia y ejecutar instalación, build y suite nativos. |
| H04 | Bajo y abierto. Kanban concentra navegación, listas, arrastre y filtros. | Aumenta la superficie de regresión al introducir respuestas asíncronas. | Separar las responsabilidades afectadas cuando se adapten los flujos y respaldar el cambio con regresiones. |

Las validaciones pendientes constituyen insumos para KAN-34 y KAN-35. El avance verificado y sus límites figuran en la [validación funcional](../archive/frontend-audit/functional-validation.md).

El [análisis del modelo PostgreSQL](postgresql-model.md#adaptación-de-la-api-y-de-los-diagramas) detalla las decisiones implementadas de estados, retiro e historial. El equipo debe confirmar la estrategia transaccional, los índices mediante planes de consulta y el esquema y los roles de migración y ejecución antes del despliegue compartido.
