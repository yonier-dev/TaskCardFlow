# Estado del proyecto

Actualizado el **10 de diciembre de 2026**. Referencia local de `origin/main` y base de trabajo: `1df0c1c`. Los estados siguientes describen evidencia técnica del repositorio. **El estado oficial de Jira queda sin verificar.**

## Cambio local en yonier

**Angular REST cubre 37/38 operaciones localmente.**

ST08 conecta EP-37 y EP-38. El rediseño visual
abarca Kanban, autenticación, perfil y Mis tableros.

Commits locales anteriores al sexto corte:

- 5604578: ST08 y métricas.
- 47338e5: detalle responsive de tarjeta.
- 8db61ee: etiquetas y herramientas.
- a4ec49e: unificación de diálogos.
- 0398ebf: listas, tarjetas enriquecidas y WIP.

El sexto corte incorpora:

- Login y registro con composición SaaS Tokyo Night.
- Perfil y cambio de contraseña rediseñados.
- Dashboard con resumen, búsqueda y filtros locales.
- Tarjetas de tableros y menús contextuales.
- Diálogos de creación, edición, archivo y restauración.
- Estados vacíos, carga y errores.
- Limpieza de selección obsoleta y estilos sin uso.

Validación manual reportada por Yonier:

- 102/102 comprobaciones cuantificadas, con posibles solapamientos.
- Validación responsive integral: 30/30.
- Regresión funcional Demo: 10/10.

Regresión automatizada: 79 pruebas registradas,
77 aprobadas, 0 fallidas y 2 omitidas.
TypeScript y builds Demo/REST correctos, sin advertencias.

Consultar [evidencia del rediseño](frontend/responsive-redesign.md)
y [ST08](integration/kan-33/08-history-metrics.md).

Pendiente de publicación e integración en main.
EP-24 sigue pendiente de KAN-44.
La consola aislada y la aceptación formal de KAN-34/35
y ST09 permanecen pendientes.

## Cobertura en main

| Superficie | Operaciones REST | Estado |
| --- | --- | --- |
| Backend NestJS | **38/38** | EP-01 a EP-38 registrados. GET raíz es adicional. EP-24 (movimiento) de KAN-44 implementada en la rama `andres` (no publicada en main). |
| Angular REST | **32/38** | EP-01–03, EP-07–23 y EP-25–36 conectadas. Pendientes **EP-04–06** (perfil), **EP-24** (movimiento), **EP-37** (historial) y **EP-38** (métricas). |
| Angular Demo | Datos en memoria | Flujos simulados de identidad, perfil, tableros, miembros, listas, tarjetas, movimiento, colaboración e informes. |
| PostgreSQL | DDL y M01/M02 versionados | Validación local con PostgreSQL 18.7 y TLS. Existe evidencia histórica de aplicación de migraciones en PostgreSQL 17.12 por el responsable. |

NestJS usa sesión persistente mediante JWT y consultas PostgreSQL con rol restringido. Angular mantiene el token REST en memoria. EP-11 trae el snapshot Kanban. Las búsquedas y filtros se aplican localmente sobre datos autorizados. El historial y las métricas tienen rutas backend protegidas y pantallas REST implementadas localmente. KAN-41 llegó a main mediante el [PR #22](https://github.com/yonier-dev/TaskCardFlow/pull/22) con `b26aca4`, `305b3ab` y `f7598eb` como ancestros.

En esta reorganización pasaron **42 pruebas unitarias**, **133 HTTP con PostgreSQL aislado**, **61 pruebas frontend** y **39 pasos Postman por HTTP mediante un adaptador Node**. TypeScript, los builds de NestJS y Angular Demo/REST, y el lint backend pasaron. La suite Angular omitió por defecto el caso conectado ST06, que tiene evidencia en su [corte](integration/kan-33/06-selectors-labels.md). La colección Postman conserva la clasificación del corte usado para su recorrido. Su inventario de 38 fichas sigue el contrato, pero sus etiquetas de disponibilidad son históricas. Consulta la [matriz](integration/rest-traceability.md) para el estado actual y [aceptación](testing/acceptance.md) para casos por dominio.

El arranque de ambas terminales y el preflight CORS se comprobaron con PostgreSQL local y puertos alternativos en una copia temporal. Los puertos 3000 y 4200 estaban ocupados en WSL.

## Jira · estado técnico comprobable

| Jira | Alcance documentado | Estado y pendiente |
| --- | --- | --- |
| KAN-21 | Rutas, build y arranque | En main, arranque y build comprobados. |
| KAN-22 | Sistema visual, navegación y diálogos | En main, evidencia de recursos y pruebas; contraste y navegación requieren aceptación final. |
| KAN-23 | Registro e inicio de sesión | Demo y REST en main; recorrido ST-01 aislado. |
| KAN-24 | Gestión de tableros | Demo y REST en main; recorrido ST-02 aislado. |
| KAN-25 | Miembros, roles y permisos | Demo y REST en main; recorrido ST-02 por rol. |
| KAN-26 | Perfil e identidad | Demo y perfil REST en main. ST04 integrado mediante PR #25. |
| KAN-27 | Listas, WIP y archivo | Listas REST y admisión WIP en main; movimiento REST pendiente. |
| KAN-28 | Alta, edición y retiro de tarjeta | Demo y REST en main; evidencia ST-03. |
| KAN-29 | Traslado y orden | Demo en main; validaciones táctiles y de cancelación pendientes; REST depende de EP-24. |
| KAN-30 | Responsables, prioridad y vencimiento | REST ST06 en main con evidencia de revisión concurrente. |
| KAN-31 | Etiquetas, checklist y comentarios | REST ST06/ST07 en main; falta recorrido transversal por rol en Angular. |
| KAN-32 | Búsqueda, filtros e historial | Búsqueda y filtros locales; historial REST validado localmente, pendiente de integración. |
| KAN-33 | Integración Angular con REST | Implementación parcial. Ver cortes abajo. |
| KAN-34 | Responsive, según registros de validación | Rediseño visual local con 30/30 comprobaciones responsive reportadas; pendiente aceptación formal, compatibilidad y auditoría de accesibilidad. |
| KAN-35 | Validación y compatibilidad, según registros | Parcialmente validada; faltan recorridos de navegador y plataformas objetivo. |
| [KAN-36](jira/KAN-36.md) | Inicializar proyecto NestJS | Base NestJS y TLS en main; validada localmente. |
| [KAN-37](jira/KAN-37.md) | Modelo relacional y base de datos | Esquema y M01/M02 en main; instalación/actualización aisladas verificadas. |
| [KAN-38](jira/KAN-38.md) | Implementar autenticación y usuarios | EP-01–03 en main y probadas. |
| [KAN-39](jira/KAN-39.md) | Implementar módulo de tableros | EP-07–11 en main y probadas. |
| [KAN-40](jira/KAN-40.md) | Implementar miembros, roles y permisos | EP-12–15 en main y probadas. |
| [KAN-41](jira/KAN-41.md) | Implementar gestión del perfil de usuario | API EP-04–06 en main vía PR #22. ST04 frontend integrado vía PR #25. Queda la verificación específica del proxy. |
| [KAN-42](jira/KAN-42.md) | Implementar módulo de listas | EP-16–19 en main y probadas. |
| [KAN-43](jira/KAN-43.md) | Implementar módulo de tarjetas | EP-20–23 en main y probadas. |
| [KAN-44](jira/KAN-44.md) | Implementar movimiento de tarjetas y límites WIP | EP-24 implementada en la rama `andres` (movimiento intra e interlista, ancla, roles, WIP, concurrencia). Pendiente de publicación en main. |
| [KAN-45](jira/KAN-45.md) | Responsables, etiquetas, prioridades y vencimientos | EP-25–28 en main y probadas con Angular ST06. |
| [KAN-46](jira/KAN-46.md) | Implementar checklist y comentarios | EP-29–36 en main y probadas en API; ST07 en main con aceptación integral pendiente. |
| [KAN-47](jira/KAN-47.md) | Búsqueda, filtros e historial | Historial EP-37 en main y probado en API. Panel REST integrado localmente en ST08. |
| [KAN-48](jira/KAN-48.md) | Completar integración y documentación API REST | ST-01 a ST-06 con evidencia del corte; integración y aceptación global pendientes. |
| [KAN-49](jira/KAN-49.md) | Ejecutar pruebas de seguridad y reglas de negocio | Hay evidencia de seguridad aislada; cierre bloqueado por alcance integral y EP-24. |
| [KAN-50](jira/KAN-50.md) | Métricas del tablero | EP-38 en main y probado en API; panel REST integrado localmente en ST08. |
| [KAN-51](jira/KAN-51.md) | Preparar backend para despliegue y entrega | Preparación parcial; despliegue y aceptación del entorno objetivo pendientes. |

### KAN-33

| Corte | Estado |
| --- | --- |
| [ST-01](integration/kan-33/01-http-authentication.md) | Infraestructura HTTP e identidad en main, con recorrido aislado. |
| [ST-02](integration/kan-33/02-boards-members.md) | Tableros y miembros en main, con recorrido aislado por rol. |
| [ST-03](integration/kan-33/03-lists-cards-kanban.md) | Kanban, listas y tarjetas en main, con verificación aislada de admisión WIP. |
| [ST04](integration/kan-33/04-profile.md) | Perfil REST Angular en main vía PR #25. Pruebas conectadas aisladas y 31/31 comprobaciones manuales reportadas por Yonier. |
| Movimiento y WIP | Corte pendiente de EP-24. No hay ficha independiente de subtarea en los registros versionados consultados. |
| [ST06](integration/kan-33/06-selectors-labels.md) | Selectores y etiquetas en main, con verificación concurrente aislada. |
| [ST07](integration/kan-33/07-checklist-comments.md) | Checklist y comentarios en main; persiste la aceptación integrada por rol. |
| [ST08](integration/kan-33/08-history-metrics.md) | Historial y métricas REST implementados y validados localmente. Pendiente de integración en main. |
| ST09 | Regresión integral de UI por rol, consistencia ante fallos y entorno de entrega, según la evidencia de ST07. |

### KAN-48

| Subtareas | Evidencia |
| --- | --- |
| ST-01, ST-02 y ST-03 | [Inventario, conformidad DTO/HTTP y hallazgos](integration/kan-48/index.md) del Bloque A. F-01 y F-09 corregidos en A.2; F-06 con obligaciones pendientes en nuevas rutas y proxy. |
| [ST-04](integration/kan-48/07-rest-collection.md) | Colección y fixture del corte de integración. |
| [ST-05](integration/kan-48/08-integrated-validation.md) | Validación integrada del corte. |
| [ST-06](integration/kan-48/09-angular-integration-readiness.md) | Diseño verificable de los cortes de Angular; el consumo efectivo se registra en KAN-33. |

## Bloqueos y próximos pasos

- **KAN-44** implementada en la rama `andres`. Pendiente de ejecución de pruebas HTTP aisladas, revisión y publicación en main. Verificar ausencia de regresiones en las demás operaciones REST.
- **KAN-33** puede avanzar en perfil, historial y métricas en paralelo. Completar aceptación de ST07 por rol y regresión de errores y sesión.
- **KAN-34/35/49** requieren recorridos finales responsive, teclado, accesibilidad, navegadores, roles y seguridad. Consulta las [validaciones pendientes](integration/pending-decisions.md).
- **KAN-51** requiere destino aprobado, límites por ruta en el proxy y verificación de runtime, TLS y permisos en el entorno objetivo.
