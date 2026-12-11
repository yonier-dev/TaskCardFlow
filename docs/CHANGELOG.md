# Historial de avances

Las fechas corresponden a Git cuando se indica un día. Los resultados de cada corte se conservan en sus informes.

| Hito | Evidencia |
| --- | --- |
| 2026-12-11 · [Auditoría de producción](testing/auditoria-produccion-2026-12-11.md) | En yonier sobre 9d308a3. Se corrigieron el guardado implícito con Enter, el control JSON de EP-24 y la reaplicación explícita de selectores. 507 casos únicos aprobados, builds y restauración aislada verificados. NO-GO hasta verificar ingreso y configuración del destino. |
| Arquitectura inicial | Angular Demo y diseño visual en el historial frontend. NestJS inicial `9f9db78`, configuración `4b6a79f`, TLS y ciclo de vida `efbd21a`. Esquema y modelo PostgreSQL en `39acc44`, `87a29f9` y `97112e8`. |
| Identidad REST | Registro, login y logout con sesión persistente. Angular ST-01 en `c55f7f7`. |
| Tableros y miembros | Angular ST-02 en `bd49b61`, con roles y padrón administrativo. |
| Listas y tarjetas | Angular ST-03 en `aa05de8`, con Kanban y WIP de admisión. |
| 2026-12-09 · Selectores, historial y métricas API | Adriana Noscue en `3abdf0d`, `3fb6362` y `8b53ba1`; integración PR #20 `050bfa5`. |
| 2026-12-09 · Checklist y comentarios API | Samuel en `493fef3`; integración y correcciones en `e3c70a6` y `4c4734c`. |
| 2026-12-10 · Angular ST06 y ST07 | Selectores, etiquetas, checklist y comentarios en `15b0f7b` y `b8fa63a`; PR #23 `479c984`. |
| 2026-12-10 · Perfil API | Andrés Quiceno en `b26aca4`, integración de main en `305b3ab` y correcciones de Yonier Vega en `f7598eb`; PR #22 `415690d`. |
| 2026-12-10 · [Regresión ST09](integration/kan-33/09-integrated-acceptance.md) | Validación aislada y navegador por rol. Corrección local de búsqueda y filtros sobre EP-11. |
| 2026-12-10 · [Angular ST05](integration/kan-33/05-card-movement.md) | EP-24 en main por PR #29, merge `f213062` y commit `2f86fd6`, con diálogo y arrastre para ADMIN, reconciliación EP-11 y cobertura 38/38. Aceptación manual local reportada, pulido visual Tokyo Night, 94 pruebas aprobadas y builds sin advertencias. La evidencia de ese corte se conserva en ST05. |
| 2026-12-10 · Auditoría KAN-44 | Corrección local sobre `deddbb2`: WIP activo, anclas válidas, no-ops visibles, timestamps, verificación de query y carreras con PostgreSQL. 165 HTTP y 42 unitarias aprobadas. Corrección `191a150` integrada en main por PR #28 (`e27f4cc`). |
| 2026-12-10 · Movimiento y WIP API (KAN-44 / EP-24) | Andrés Quiceno en `af7162b`, integrado mediante PR #26 (`deddbb2`). Implementación de `PATCH /tarjetas/:cardId/mover`: movimiento intra e interlista, ancla `beforeId`, límites WIP, roles ADMIN, transacción atómica y evento `CARD_MOVED`/`CARD_REORDERED`. |
| Reorganización documental · pendiente de publicar | Documentación central, arranque consolidado, guías de continuidad y rutas de recursos actualizadas. |

[Pruebas y aceptación](testing/acceptance.md) · [Evidencias KAN-48](integration/kan-48/index.md) · [Auditoría frontend](archive/frontend-audit/index.md)
