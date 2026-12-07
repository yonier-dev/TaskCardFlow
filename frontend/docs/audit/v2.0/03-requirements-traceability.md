# Requisitos y trazabilidad

Fuentes locales: [README](../../../../README.md), [esquema SQL](../../../../database/schema.sql), [inventario de Figma](../../figma-frames.json) y guías técnicas. El README cita RF-05, CU-16 y RN-05 para retiro de tarjeta e integridad de historial. Los permisos provisionales y la semántica de WIP se distinguen de los requisitos publicados.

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

Los resultados se detallan en la [matriz funcional](04-functional-test-matrix.md). El retiro simulado conserva historial. La FK NO ACTION de PostgreSQL requiere una decisión para el borrado físico.
