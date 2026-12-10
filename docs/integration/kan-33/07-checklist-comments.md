# ST07 — Checklist y comentarios REST

## Alcance

Integración de EP-29 a EP-36 mediante CollaborationHttp,
KanbanState, ChecklistEditor y CommentsEditor.

## Comportamiento

- ADMIN: gestión de checklist, ítems y comentarios.
- MIEMBRO: cambio de estado de ítems y comentarios.
- OBSERVADOR: lectura.
- Reconciliación mediante EP-11 y EP-20.
- Validación de textos, recursos y permisos.
- Sin reintentos automáticos de escrituras inciertas.
- Conservación del borrador de comentario ante errores.
- Eliminaciones confirmadas mediante HTTP 204.

## Evidencia

- TypeScript y build Angular correctos.
- 21 pruebas manuales aprobadas.
- 22 pruebas Kanban aprobadas, incluidas 10 nuevas de ST07.
- Última regresión general: 59 aprobadas, 0 fallidas,
  1 omitida, anterior a las dos pruebas de borradores.

## Pendientes para ST09

- Integración conectada contra PostgreSQL aislado.
- Carrera de creación de checklist y cascada.
- Reversión visual de checkbox ante errores.
- Regresión integral y accesibilidad.

No se considera aprobada la integración aislada todavía.
