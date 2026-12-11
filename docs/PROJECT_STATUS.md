# Estado del proyecto

Actualizado el **11 de diciembre de 2026**. La auditoría local se realizó en yonier sobre 9d308a3. Las referencias de PR y validación previas se conservan como histórico. **El estado oficial de Jira queda sin verificar.**

## Auditoría del corte de entrega

- **507 casos únicos aprobados** de un inventario inicial de 349. Los 158 nuevos cubren API, Angular, SQL y Chromium. El informe explica el conteo, la ejecución separada de los tres recorridos conectados y la trazabilidad de 38/38 operaciones.
- Se corrigió el envío implícito del editor al pulsar Enter, la clasificación JSON de EP-24 y la revisión explícita de conflictos de selectores sin escrituras confirmadas.
- **NO-GO para publicación.** Persiste la verificación del ingreso Vercel–Render, la identidad de red del limitador y los permisos efectivos, RLS y TLS del destino Supabase. Los builds, las pruebas con PostgreSQL TLS aislado y el ensayo local de restauración están verificados.

[Informe de auditoría](testing/auditoria-produccion-2026-12-11.md) · [Runbook de despliegue](deployment/release.md)

## KAN-44 y ST05

El PR #26 registró EP-24 en main. La auditoría de `yonier` corrigió admisión WIP, anclas, no-ops y timestamps, y verificó la validación HTTP existente. La corrección `191a150` se integró en `main` mediante el [pr #28](https://github.com/yonier-dev/taskcardflow/pull/28) (`e27f4cc`). El PR #29 integró [ST05](integration/kan-33/05-card-movement.md) mediante el merge `f213062` con el commit `2f86fd6`. Angular conecta **38/38 operaciones REST** en main. ST05 cuenta con aceptación manual local de los recorridos reportados, pulido visual y regresión de 94 pruebas aprobadas, 0 fallidas y 3 omitidas. Los builds Demo y REST terminan sin advertencias. El [corte ST09](integration/kan-33/09-integrated-acceptance.md) registra la regresión y los pendientes de aceptación.

El rediseño responsive de Kanban, autenticación, perfil y espacio de trabajo, junto con ST08 (historial y métricas REST), se integró mediante el [PR #27](https://github.com/yonier-dev/TaskCardFlow/pull/27) en `e2b39a9`. El corte reportó **102/102 comprobaciones manuales**, con posibles solapamientos, incluidas **30/30 responsive** y **10/10 de regresión Demo**. La suite frontend registró **77 aprobadas de 79**, con dos omitidas. Consulta la [evidencia responsive](frontend/responsive-redesign.md) y la [validación de ST08](integration/kan-33/08-history-metrics.md).

## Cobertura en main

| Superficie | Operaciones REST | Estado |
| --- | --- | --- |
| Backend NestJS | **38/38** | EP-01 a EP-38 registrados. GET raíz es adicional. EP-24 (movimiento) de KAN-44 registrada en main vía PR #26; corrección en main por PR #28. |
| Angular REST | **38/38** | EP-01–38 conectadas, incluida EP-24 vía PR #29. |
| Angular Demo | Datos en memoria | Flujos simulados de identidad, perfil, tableros, miembros, listas, tarjetas, movimiento, colaboración e informes. |
| PostgreSQL | DDL y M01/M02 versionados | Validación local con PostgreSQL 18.7 y TLS. Existe evidencia histórica de aplicación de migraciones en PostgreSQL 17.12 por el responsable. |

NestJS usa sesión persistente mediante JWT y consultas PostgreSQL con rol restringido. Angular mantiene el token REST en memoria. EP-11 trae el snapshot Kanban. Las búsquedas y filtros se aplican localmente sobre datos autorizados. El historial y las métricas tienen rutas backend protegidas y pantallas REST integradas por PR #27. KAN-41 llegó a main mediante el [PR #22](https://github.com/yonier-dev/TaskCardFlow/pull/22) con `b26aca4`, `305b3ab` y `f7598eb` como ancestros.

En la reorganización anterior pasaron **42 pruebas unitarias**, **133 HTTP con PostgreSQL aislado**, **61 pruebas frontend** y **39 pasos Postman por HTTP mediante un adaptador Node**. TypeScript, los builds de NestJS y Angular Demo/REST, y el lint backend pasaron. La suite Angular omitió por defecto el caso conectado ST06, que tiene evidencia en su [corte](integration/kan-33/06-selectors-labels.md). La colección Postman tiene 38 fichas y el validador verificó 40 pasos enlazados. EP-24 se sumó al recorrido; las demás fichas conservan la clasificación del corte anterior. Consulta la [matriz](integration/rest-traceability.md) para el estado actual y [aceptación](testing/acceptance.md) para casos por dominio.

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
| KAN-27 | Listas, WIP y archivo | Listas REST y admisión WIP en main; movimiento REST integrado por PR #29. |
| KAN-28 | Alta, edición y retiro de tarjeta | Demo y REST en main; evidencia ST-03. |
| KAN-29 | Traslado y orden | Demo y ST05 REST en main, con aceptación manual previa de ST05 reportada y evidencia transversal en ST09. |
| KAN-30 | Responsables, prioridad y vencimiento | REST ST06 en main con evidencia de revisión concurrente. |
| KAN-31 | Etiquetas, checklist y comentarios | REST ST06/ST07 en main; falta recorrido transversal por rol en Angular. |
| KAN-32 | Búsqueda, filtros e historial | Búsqueda y filtros locales; historial REST integrado en ST08. |
| KAN-33 | Integración Angular con REST | 38/38 operaciones conectadas en main. ST09 parcialmente validada en el corte local. |
| KAN-34 | Responsive, según registros de validación | Rediseño visual integrado con 30/30 comprobaciones responsive reportadas; pendiente aceptación formal, compatibilidad y auditoría de accesibilidad. |
| KAN-35 | Validación y compatibilidad, según registros | Parcialmente validada; faltan recorridos de navegador y plataformas objetivo. |
| [KAN-36](jira/KAN-36.md) | Inicializar proyecto NestJS | Base NestJS y TLS en main; validada localmente. |
| [KAN-37](jira/KAN-37.md) | Modelo relacional y base de datos | Esquema y M01/M02 en main; instalación/actualización aisladas verificadas. |
| [KAN-38](jira/KAN-38.md) | Implementar autenticación y usuarios | EP-01–03 en main y probadas. |
| [KAN-39](jira/KAN-39.md) | Implementar módulo de tableros | EP-07–11 en main y probadas. |
| [KAN-40](jira/KAN-40.md) | Implementar miembros, roles y permisos | EP-12–15 en main y probadas. |
| [KAN-41](jira/KAN-41.md) | Implementar gestión del perfil de usuario | API EP-04–06 en main vía PR #22. ST04 frontend integrado vía PR #25. Queda la verificación específica del proxy. |
| [KAN-42](jira/KAN-42.md) | Implementar módulo de listas | EP-16–19 en main y probadas. |
| [KAN-43](jira/KAN-43.md) | Implementar módulo de tarjetas | EP-20–23 en main y probadas. |
| [KAN-44](jira/KAN-44.md) | Implementar movimiento de tarjetas y límites WIP | EP-24 en main. Corrección de conformidad en main por PR #28. |
| [KAN-45](jira/KAN-45.md) | Responsables, etiquetas, prioridades y vencimientos | EP-25–28 en main y probadas con Angular ST06. |
| [KAN-46](jira/KAN-46.md) | Implementar checklist y comentarios | EP-29–36 en main y probadas en API; ST07 en main con aceptación integral pendiente. |
| [KAN-47](jira/KAN-47.md) | Búsqueda, filtros e historial | Historial EP-37 en main y probado en API. Panel REST integrado en ST08. |
| [KAN-48](jira/KAN-48.md) | Completar integración y documentación API REST | ST-01 a ST-06 con evidencia del corte; integración y aceptación global pendientes. |
| [KAN-49](jira/KAN-49.md) | Ejecutar pruebas de seguridad y reglas de negocio | Hay evidencia de seguridad aislada; cierre pendiente de aceptación integral. |
| [KAN-50](jira/KAN-50.md) | Métricas del tablero | EP-38 en main y probado en API; panel REST integrado en ST08. |
| [KAN-51](jira/KAN-51.md) | Preparar backend para despliegue y entrega | Preparación parcial; despliegue y aceptación del entorno objetivo pendientes. |

### KAN-33

| Corte | Estado |
| --- | --- |
| [ST-01](integration/kan-33/01-http-authentication.md) | Infraestructura HTTP e identidad en main, con recorrido aislado. |
| [ST-02](integration/kan-33/02-boards-members.md) | Tableros y miembros en main, con recorrido aislado por rol. |
| [ST-03](integration/kan-33/03-lists-cards-kanban.md) | Kanban, listas y tarjetas en main, con verificación aislada de admisión WIP. |
| [ST04](integration/kan-33/04-profile.md) | Perfil REST Angular en main vía PR #25. Pruebas conectadas aisladas y 31/31 comprobaciones manuales reportadas por Yonier. |
| [ST05](integration/kan-33/05-card-movement.md) | EP-24 conectada, validada con PostgreSQL aislado y aceptación manual local reportada. Integrada por PR #29. |
| [ST06](integration/kan-33/06-selectors-labels.md) | Selectores y etiquetas en main, con verificación concurrente aislada. |
| [ST07](integration/kan-33/07-checklist-comments.md) | Checklist y comentarios en main; persiste la aceptación integrada por rol. |
| [ST08](integration/kan-33/08-history-metrics.md) | Historial y métricas REST integrados en main por PR #27. |
| [ST09](integration/kan-33/09-integrated-acceptance.md) | Regresión aislada y navegador. Corrección local de búsqueda y filtros REST. Pendientes en el informe. |

### KAN-48

| Subtareas | Evidencia |
| --- | --- |
| ST-01, ST-02 y ST-03 | [Inventario, conformidad DTO/HTTP y hallazgos](integration/kan-48/index.md) del Bloque A. F-01 y F-09 corregidos en A.2; F-06 con obligaciones pendientes en nuevas rutas y proxy. |
| [ST-04](integration/kan-48/07-rest-collection.md) | Colección y fixture del corte de integración. |
| [ST-05](integration/kan-48/08-integrated-validation.md) | Validación integrada del corte. |
| [ST-06](integration/kan-48/09-angular-integration-readiness.md) | Diseño verificable de los cortes de Angular; el consumo efectivo se registra en KAN-33. |

## Bloqueos y próximos pasos

- **KAN-44** validada localmente con 165 HTTP y 42 unitarias aprobadas. Corrección publicada por PR #28. ST05 publicado por PR #29.
- **KAN-33** dispone de 38/38 operaciones Angular REST conectadas en main. Revisar el delta local de ST09 y completar los recorridos pendientes del informe.
- **KAN-34/35/49** requieren recorridos finales responsive, teclado, accesibilidad, navegadores, roles y seguridad. Consulta las [validaciones pendientes](integration/pending-decisions.md).
- **KAN-51** requiere destino aprobado, límites por ruta en el proxy y verificación de runtime, TLS y permisos en el entorno objetivo.
